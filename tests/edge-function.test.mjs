import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");

function loadEdgeHandler({
  env = {},
  existingLog = null,
  fetchImpl = async () => ({ ok: true, text: async () => "" }),
} = {}) {
  const tsCode = fs.readFileSync(
    path.join(ROOT, "supabase/functions/dispatch-notifications/index.ts"),
    "utf8",
  );
  // Eliminar import ESM de Deno y transpilar tipos TS a JS ejecutable en Node
  const withoutImport = tsCode.replace(
    /^import\s+\{\s*createClient\s*\}\s+from\s+["'][^"']+["'];?\s*/m,
    "",
  );
  const jsCode = stripTypeScriptTypes(withoutImport);

  const insertedLogs = [];
  const updatedLogs = [];
  let capturedHandler = null;

  const mockSupabase = {
    from: (table) => {
      assert.equal(table, "notificaciones_log");
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: existingLog, error: null }),
          }),
        }),
        insert: async (row) => {
          insertedLogs.push(row);
          return { error: null };
        },
        update: (patch) => ({
          eq: async (col, val) => {
            updatedLogs.push({ col, val, patch });
            return { error: null };
          },
        }),
      };
    },
  };

  const context = {
    createClient: () => mockSupabase,
    Deno: {
      env: { get: (k) => env[k] },
      serve: (fn) => {
        capturedHandler = fn;
      },
    },
    fetch: fetchImpl,
    AbortController,
    Request,
    Response,
    setTimeout,
    clearTimeout,
  };

  vm.runInNewContext(jsCode, context);
  assert.equal(typeof capturedHandler, "function", "Deno.serve debe registrar un handler");
  return { handler: capturedHandler, insertedLogs, updatedLogs };
}

test("dispatch-notifications rechaza con 401 si falta WEBHOOK_SECRET o el header es inválido", async () => {
  const { handler } = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto-super-seguro",
    },
  });

  const resSinAuth = await handler(
    new Request("https://fn.local", { method: "POST", body: "{}" }),
  );
  assert.equal(resSinAuth.status, 401);

  const resInvalido = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { authorization: "Bearer incorrecto" },
      body: "{}",
    }),
  );
  assert.equal(resInvalido.status, 401);
});

test("dispatch-notifications rechaza con 401 cuando WEBHOOK_SECRET no está configurado", async () => {
  const { handler } = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "",
    },
  });

  const res = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { "x-webhook-secret": "" },
      body: "{}",
    }),
  );
  assert.equal(res.status, 401);
});

test("dispatch-notifications devuelve 500 controlado ante JSON malformado", async () => {
  const { handler } = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto",
    },
  });

  const res = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { "x-webhook-secret": "secreto" },
      body: "{json-roto",
    }),
  );
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.ok, false);
});

test("dispatch-notifications escapa payloads XSS en HTML de correo", async () => {
  const sentEmails = [];
  const { handler, insertedLogs } = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto",
      RESEND_API_KEY: "re_test_key",
      ADMIN_EMAIL: "admin@puntosilicio.com",
    },
    fetchImpl: async (url, options) => {
      if (String(url).includes("api.resend.com")) {
        sentEmails.push(JSON.parse(options.body));
      }
      return { ok: true, text: async () => "" };
    },
  });

  const res = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { authorization: "Bearer secreto" },
      body: JSON.stringify({
        type: "INSERT",
        table: "solicitudes_contacto",
        record: {
          id: "abc-123",
          origen: "web",
          nombre: '<script>alert("xss")</script>',
          contacto: "8888-8888",
          mensaje: 'Hola & "equipo" <img src=x onerror=alert(1)>',
        },
      }),
    }),
  );

  assert.equal(res.status, 200);
  assert.equal(sentEmails.length, 1);
  const html = sentEmails[0].html;
  assert.doesNotMatch(html, /<script>|<img\s+src=x/i);
  assert.match(html, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/);
  assert.match(html, /&amp;/);
  assert.equal(insertedLogs.length, 1);
  assert.equal(insertedLogs[0].estado, "enviado");
});

test("dispatch-notifications maneja UPDATE de ordenes_taller sin crashear si falta record.estado", async () => {
  const sentEmails = [];
  const { handler } = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto",
      RESEND_API_KEY: "re_test_key",
    },
    fetchImpl: async (url, options) => {
      if (String(url).includes("api.resend.com")) sentEmails.push(JSON.parse(options.body));
      return { ok: true, text: async () => "" };
    },
  });

  // Sin record.estado: no debe lanzar 500
  const resSinEstado = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { authorization: "Bearer secreto" },
      body: JSON.stringify({
        type: "UPDATE",
        table: "ordenes_taller",
        record: { id: "ord-1", codigo_seguimiento: "PS-1", cliente_email: "c@test.com" },
        old_record: { estado: "recibido" },
      }),
    }),
  );
  assert.equal(resSinEstado.status, 200);
  assert.equal(sentEmails.length, 0);

  // Cambio real de estado: sí envía correo
  const resValido = await handler(
    new Request("https://fn.local", {
      method: "POST",
      headers: { authorization: "Bearer secreto" },
      body: JSON.stringify({
        type: "UPDATE",
        table: "ordenes_taller",
        record: {
          id: "ord-1",
          codigo_seguimiento: "PS-1",
          cliente_nombre: "Luis",
          equipo: "PC",
          cliente_email: "c@test.com",
          estado: "listo",
        },
        old_record: { estado: "reparacion" },
      }),
    }),
  );
  assert.equal(resValido.status, 200);
  assert.equal(sentEmails.length, 1);
  assert.match(sentEmails[0].html, /LISTO/);
});

test("dispatch-notifications respeta idempotencia si ya fue enviado y reintenta si falló", async () => {
  const sentEmails = [];
  const baseReq = () =>
    new Request("https://fn.local", {
      method: "POST",
      headers: { authorization: "Bearer secreto" },
      body: JSON.stringify({
        type: "INSERT",
        table: "solicitudes_contacto",
        record: { id: "req-1", origen: "web", nombre: "Ana", contacto: "8888-8888", mensaje: "Ayuda" },
      }),
    });

  // Ya enviado: no reenvía
  const alreadySent = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto",
      RESEND_API_KEY: "re_test_key",
      ADMIN_EMAIL: "admin@puntosilicio.com",
    },
    existingLog: { id: "log-1", estado: "enviado", intentos: 1 },
    fetchImpl: async () => {
      sentEmails.push("called");
      return { ok: true, text: async () => "" };
    },
  });
  await alreadySent.handler(baseReq());
  assert.equal(sentEmails.length, 0);

  // Fallido previo: reintenta y actualiza el log
  const failedBefore = loadEdgeHandler({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      WEBHOOK_SECRET: "secreto",
      RESEND_API_KEY: "re_test_key",
      ADMIN_EMAIL: "admin@puntosilicio.com",
    },
    existingLog: { id: "log-1", estado: "fallido", intentos: 1 },
    fetchImpl: async () => {
      sentEmails.push("retried");
      return { ok: true, text: async () => "" };
    },
  });
  await failedBefore.handler(baseReq());
  assert.equal(sentEmails.length, 1);
  assert.equal(failedBefore.updatedLogs.length, 1);
  assert.equal(failedBefore.updatedLogs[0].patch.estado, "enviado");
  assert.equal(failedBefore.updatedLogs[0].patch.intentos, 2);
});
