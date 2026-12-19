import test from "node:test";
import assert from "node:assert/strict";
import { deepEqual as crossRealmDeepEqual } from "node:assert";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

// ---------------------------------------------------------------------------
// 1. Seguridad estática en front-end y admin-app
// ---------------------------------------------------------------------------
test("front-end y admin-app no exponen service_role ni secretos privados", () => {
  for (const relDir of ["front-end/js", "admin-app/www/js"]) {
    const jsDir = path.join(ROOT, relDir);
    if (!fs.existsSync(jsDir)) continue;
    const files = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js"));

    for (const file of files) {
      const content = fs.readFileSync(path.join(jsDir, file), "utf8");
      assert.doesNotMatch(
        content,
        /SUPABASE_SERVICE_ROLE_KEY|RESEND_API_KEY|WHATSAPP_TOKEN/i,
        `Secreto privado detectado en ${relDir}/${file}`,
      );
    }
  }
});

test("front-end/js y admin-app/www/js/admin.js no usan sinks peligrosos (eval, document.write, new Function, innerHTML dinámico)", () => {
  const targets = [
    ...fs
      .readdirSync(path.join(ROOT, "front-end/js"))
      .filter((f) => f.endsWith(".js"))
      .map((f) => `front-end/js/${f}`),
    "admin-app/www/js/admin.js",
  ];

  for (const relPath of targets) {
    const content = read(relPath);
    assert.doesNotMatch(
      content,
      /\beval\s*\(|document\.write\s*\(|new\s+Function\s*\(|insertAdjacentHTML\s*\(/,
      `Sink peligroso detectado en ${relPath}`,
    );

    // innerHTML/outerHTML solo se permite con literales estáticos sin interpolación ${...}
    const htmlAssignments = content.match(/(?:innerHTML|outerHTML)\s*=\s*`[^`]*\$\{[^`]*`/g);
    assert.equal(
      htmlAssignments,
      null,
      `Interpolación dinámica en innerHTML/outerHTML detectada en ${relPath}`,
    );
  }
});

// ---------------------------------------------------------------------------
// 2. Seguridad RLS en migraciones SQL
// ---------------------------------------------------------------------------
test("Todas las tablas públicas tienen RLS habilitado y sin SELECT público indebido en todas las migraciones", () => {
  const migrationsDir = path.join(ROOT, "supabase/migrations");
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  assert.ok(migrationFiles.length > 0, "Debe existir al menos una migración SQL");

  const allSql = migrationFiles
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n");

  for (const table of [
    "servicios",
    "ordenes_taller",
    "solicitudes_contacto",
    "notificaciones_log",
    "admin_users",
    "admin_audit_log",
    "orden_evidencias",
  ]) {
    assert.match(
      allSql,
      new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      `Falta habilitar RLS en ${table}`,
    );
  }

  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    assert.doesNotMatch(
      sql,
      /create policy .* on public\.(ordenes_taller|notificaciones_log|admin_users|admin_audit_log|orden_evidencias) for select/i,
      `Migración ${file}: tablas privadas no deben tener SELECT público directo`,
    );
    assert.doesNotMatch(
      sql,
      /create policy .* on public\.solicitudes_contacto for select .* using\s*\(\s*true\s*\)/i,
      `Migración ${file}: solicitudes_contacto no debe tener SELECT público con USING (true)`,
    );
  }
});

// ---------------------------------------------------------------------------
// 4. Pruebas unitarias de borde en front-end/js/supabase-client.js
// ---------------------------------------------------------------------------
function loadSupabaseClient(mockSupabase) {
  const code = read("front-end/js/supabase-client.js");
  const context = {
    window: { supabase: mockSupabase },
    console: { warn: () => {}, error: () => {} },
  };
  vm.runInNewContext(code, context);
  return context.window;
}

test("supabase-client maneja ausencia de SDK sin lanzar excepción", async () => {
  const win = loadSupabaseClient(undefined);
  assert.equal(win.supabaseClient, null);
  crossRealmDeepEqual(await win.submitSolicitudContacto({}), {
    ok: false,
    status: null,
    skipped: true,
  });
  crossRealmDeepEqual(await win.consultarOrdenTaller("PS-001"), {
    ok: false,
    status: null,
    skipped: true,
  });
});

test("supabase-client propaga errores de Supabase de forma controlada", async () => {
  const fakeError = { message: "RLS violation" };
  const win = loadSupabaseClient({
    createClient: () => ({
      from: () => ({ insert: async () => ({ error: fakeError, status: 403 }) }),
      rpc: async () => ({ data: null, error: fakeError, status: 403 }),
    }),
  });

  const resInsert = await win.submitSolicitudContacto({ nombre: "Test" });
  crossRealmDeepEqual(resInsert, { ok: false, status: 403, error: fakeError });

  const resRpc = await win.consultarOrdenTaller("PS-001");
  crossRealmDeepEqual(resRpc, { ok: false, status: 403, error: fakeError });
});

test("consultarOrdenTaller normaliza arreglo vacío a data: null", async () => {
  const win = loadSupabaseClient({
    createClient: () => ({
      rpc: async () => ({ data: [], error: null, status: 200 }),
    }),
  });

  const res = await win.consultarOrdenTaller("INEXISTENTE");
  crossRealmDeepEqual(res, { ok: true, status: 200, data: null });
});

// ---------------------------------------------------------------------------
// 5. Pruebas en vivo contra Supabase RLS (opcional: RUN_LIVE_TESTS=1)
// ---------------------------------------------------------------------------
test(
  "RLS en vivo bloquea lectura anónima de solicitudes_contacto y ordenes_taller",
  { skip: process.env.RUN_LIVE_TESTS !== "1" },
  async () => {
    const clientCode = read("front-end/js/supabase-client.js");
    const url = clientCode.match(/SUPABASE_URL\s*=\s*'([^']+)'/)?.[1];
    const key = clientCode.match(/SUPABASE_ANON_KEY\s*=\s*'([^']+)'/)?.[1];
    assert.ok(url && key, "No se pudo extraer SUPABASE_URL o SUPABASE_ANON_KEY");

    for (const table of [
      "solicitudes_contacto",
      "ordenes_taller",
      "notificaciones_log",
      "admin_users",
      "admin_audit_log",
      "orden_evidencias",
    ]) {
      const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      const body = await res.json();
      assert.ok(
        res.status === 401 || res.status === 403 || (Array.isArray(body) && body.length === 0),
        `Fuga de datos en ${table}: status=${res.status}`,
      );
    }

    const storageRes = await fetch(`${url}/storage/v1/object/list/evidencias-taller`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefix: "" }),
    });
    assert.ok(
      storageRes.status === 400 || storageRes.status === 401 || storageRes.status === 403,
      `Fuga de datos en bucket evidencias-taller: status=${storageRes.status}`,
    );
  },
);
