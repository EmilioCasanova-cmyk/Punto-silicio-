import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function loadSupabaseClient(mockSupabase) {
  const code = read("front-end/js/supabase-client.js");
  const context = {
    window: { supabase: mockSupabase },
    console: { warn: () => {}, error: () => {} },
  };
  vm.runInNewContext(code, context);
  return context.window;
}

function createAppHarness({ pathname = "/index.html", submitResult = { ok: true, status: 201 } } = {}) {
  const code = read("front-end/js/app.js");
  const elements = new Map();
  const makeEl = (id, initial = {}) => {
    const classes = new Set();
    const el = {
      _id: id,
      get id() {
        return this._id;
      },
      set id(val) {
        this._id = val;
        if (val) elements.set(val, this);
      },
      value: "",
      textContent: "",
      style: {},
      className: "",
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c),
      },
      setAttribute: () => {},
      addEventListener: () => {},
      appendChild: () => {},
      select: () => {},
      ...initial,
    };
    if (id) elements.set(id, el);
    return el;
  };

  makeEl("modal-name", { value: "  Ana <script>alert(1)</script>  " });
  makeEl("modal-contact", { value: " 8888-9999 " });
  makeEl("modal-service", { value: "Reparación" });
  makeEl("modal-equipment", { value: "Laptop" });
  makeEl("modal-details", { value: " No enciende " });
  makeEl("modal-summary-text");
  makeEl("modal-output-box");
  makeEl("toast-banner");
  makeEl("toast-text");
  makeEl("contact-modal");

  const submittedPayloads = [];
  let copyCalled = false;
  const documentMock = {
    getElementById: (id) => elements.get(id) ?? null,
    createElement: (tag) => makeEl(null, { tagName: tag }),
    body: { appendChild: () => {}, removeChild: () => {} },
    execCommand: () => {
      copyCalled = true;
      return true;
    },
    addEventListener: () => {},
  };

  const windowMock = {
    location: { pathname },
    addEventListener: () => {},
    submitSolicitudContacto: async (payload) => {
      submittedPayloads.push(payload);
      return submitResult;
    },
  };

  const context = {
    window: windowMock,
    document: documentMock,
    lucide: { createIcons: () => {} },
    setTimeout,
    clearTimeout,
    console: { warn: () => {}, error: () => {} },
  };

  vm.runInNewContext(code, context);
  return { context, elements, submittedPayloads, wasCopied: () => copyCalled };
}

test("supabase-client devuelve { ok: false, error } ante rechazo de red sin lanzar excepción", async () => {
  const win = loadSupabaseClient({
    createClient: () => ({
      from: () => ({
        insert: async () => {
          throw new TypeError("Failed to fetch");
        },
      }),
      rpc: async () => {
        throw new TypeError("Failed to fetch");
      },
    }),
  });

  const resInsert = await win.submitSolicitudContacto({ nombre: "Ana" });
  assert.equal(resInsert.ok, false);
  assert.equal(resInsert.status, 0);
  assert.match(resInsert.error.message, /Failed to fetch/);

  const resRpc = await win.consultarOrdenTaller("PS-001");
  assert.equal(resRpc.ok, false);
  assert.equal(resRpc.status, 0);
  assert.match(resRpc.error.message, /Failed to fetch/);
});

test("consultarOrdenTaller maneja entradas vacías o nulas devolviendo data: null", async () => {
  const calls = [];
  const win = loadSupabaseClient({
    createClient: () => ({
      rpc: async (fn, params) => {
        calls.push({ fn, params });
        return { data: [], error: null, status: 200 };
      },
    }),
  });

  for (const input of ["", null, undefined]) {
    const res = await win.consultarOrdenTaller(input);
    assert.deepEqual(JSON.parse(JSON.stringify(res)), { ok: true, status: 200, data: null });
  }
  assert.equal(calls.length, 3);
});

test("handleFormGenerate escribe resumen en textContent y detecta origen según pathname", async () => {
  const { context, elements, submittedPayloads, wasCopied } = createAppHarness({
    pathname: "/taller.html",
  });

  let prevented = false;
  await context.handleFormGenerate({
    preventDefault: () => {
      prevented = true;
    },
  });

  assert.equal(prevented, true);
  assert.equal(wasCopied(), false);
  assert.match(elements.get("modal-summary-text").textContent, /<script>alert\(1\)<\/script>/);
  assert.equal(submittedPayloads.length, 1);
  assert.equal(submittedPayloads[0].origen, "taller");
  assert.equal(submittedPayloads[0].nombre, "Ana <script>alert(1)</script>");
  assert.equal(elements.get("action-status-title").textContent, "Solicitud enviada");
  assert.equal(elements.get("action-status-message").textContent, "Tu solicitud fue enviada.");
  assert.equal(elements.get("action-status-badge").textContent, "HTTP 201");
});

test("handleFormGenerate muestra ventana emergente de error con código HTTP si submitSolicitudContacto falla", async () => {
  const { context, elements } = createAppHarness({
    pathname: "/web.html",
    submitResult: { ok: false, status: 403, error: { message: "RLS" } },
  });

  await context.handleFormGenerate({ preventDefault: () => {} });
  assert.equal(elements.get("action-status-title").textContent, "No se pudo enviar");
  assert.equal(elements.get("action-status-badge").textContent, "HTTP 403");
  assert.match(
    elements.get("action-status-message").textContent,
    /No pudimos registrar tu solicitud/,
  );
});

test("handleFormGenerate muestra 'Sin conexión (HTTP 0)' ante error de red inesperado", async () => {
  const { context, elements } = createAppHarness();
  context.window.submitSolicitudContacto = async () => {
    throw new TypeError("Failed to fetch");
  };

  await context.handleFormGenerate({ preventDefault: () => {} });
  assert.equal(elements.get("action-status-title").textContent, "No se pudo enviar");
  assert.equal(elements.get("action-status-badge").textContent, "Sin conexión (HTTP 0)");
});

test("handleFormGenerate rechaza localmente campos más cortos que las restricciones SQL", async () => {
  const { context, elements, submittedPayloads } = createAppHarness();
  elements.get("modal-name").value = "A";
  elements.get("modal-details").value = "ok";

  await context.handleFormGenerate({ preventDefault: () => {} });
  assert.equal(submittedPayloads.length, 0);
  assert.match(elements.get("toast-text").textContent, /mín\. 2/);
});

test("handleFormGenerate ignora doble envío concurrente mientras el primero sigue pendiente", async () => {
  let resolveFirst;
  const { context, elements } = createAppHarness();
  let calls = 0;
  context.window.submitSolicitudContacto = () => {
    calls += 1;
    return new Promise((resolve) => {
      resolveFirst = resolve;
    });
  };

  const first = context.handleFormGenerate({ preventDefault: () => {} });
  const second = context.handleFormGenerate({ preventDefault: () => {} });
  assert.equal(calls, 1);
  assert.equal(elements.get("modal-summary-text").textContent.includes("Ana"), true);

  resolveFirst({ ok: true });
  await Promise.all([first, second]);
  assert.equal(calls, 1);
});
