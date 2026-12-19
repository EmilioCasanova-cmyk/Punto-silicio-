(function () {
  "use strict";

  const SUPABASE_URL = "https://kmzahtekrbaysrmzysdp.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_ElFDXpNOB8RmfQyU_D-DCA_f82Uilv0";
  const PAGE_SIZE = 20;
  const INACTIVITY_MS = 20 * 60 * 1000;

  const ORDER_STATES = ["recibido", "diagnostico", "reparacion", "listo", "entregado"];
  const SOLICITUD_STATES = ["nuevo", "en_proceso", "cerrado"];
  const SERVICE_CATEGORIES = ["taller", "web", "otro"];

  if (!window.supabase) {
    console.error("No se encontró supabase.min.js");
    return;
  }

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  const state = {
    activeTab: "ordenes",
    mfaFactorId: null,
    inactivityTimer: null,
    ordenes: { filter: "activas", search: "", items: [], offset: 0, hasMore: false },
    solicitudes: { filter: "todas", items: [], offset: 0, hasMore: false },
    servicios: { filter: "todos", items: [] },
    logs: { subtab: "notif", items: [], offset: 0, hasMore: false },
  };

  // --- Helpers DOM seguros (sin innerHTML dinámico) ---
  const $ = (id) => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function toast(msg) {
    const container = $("toast-container");
    const item = el("div", "toast", msg);
    container.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  }

  function formatDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString("es-MX", {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  function showAuthError(msg) {
    const err = $("auth-error");
    if (!msg) {
      err.classList.add("hidden");
      err.textContent = "";
      return;
    }
    err.textContent = msg;
    err.classList.remove("hidden");
  }

  function openModal(title, builderFn) {
    $("modal-title").textContent = title;
    const body = $("modal-body");
    clearNode(body);
    builderFn(body);
    $("modal-backdrop").classList.remove("hidden");
  }

  function closeModal() {
    $("modal-backdrop").classList.add("hidden");
    clearNode($("modal-body"));
  }

  // --- Inactividad ---
  function resetInactivity() {
    if (state.inactivityTimer) clearTimeout(state.inactivityTimer);
    if ($("app-view").classList.contains("hidden")) return;
    state.inactivityTimer = setTimeout(() => {
      toast("Sesión cerrada por inactividad");
      handleLogout();
    }, INACTIVITY_MS);
  }

  ["pointerdown", "keydown", "touchstart"].forEach((evt) => {
    document.addEventListener(evt, resetInactivity, { passive: true });
  });

  // --- Autenticación y MFA (aal2) ---
  async function verifyAdminAndEnter() {
    const { data: aalData, error: aalErr } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalErr) {
      showAuthError("No se pudo verificar el nivel MFA.");
      return false;
    }

    if (aalData.currentLevel !== "aal2") {
      const { data: factorsData, error: fErr } = await sb.auth.mfa.listFactors();
      if (fErr) {
        showAuthError("Error consultando factores MFA.");
        return false;
      }
      const totp = (factorsData?.totp ?? []).find((f) => f.status === "verified");
      if (!totp) {
        await sb.auth.signOut();
        showAuthError("Esta cuenta no tiene un factor TOTP verificado. Configúralo en Supabase Auth.");
        return false;
      }
      state.mfaFactorId = totp.id;
      $("login-form").classList.add("hidden");
      $("mfa-form").classList.remove("hidden");
      $("mfa-code").focus();
      return false;
    }

    const { data: userRes } = await sb.auth.getUser();
    const uid = userRes?.user?.id;
    if (!uid) return false;

    const { data: adminRow, error: admErr } = await sb
      .from("admin_users")
      .select("activo")
      .eq("user_id", uid)
      .maybeSingle();

    if (admErr || !adminRow?.activo) {
      await sb.auth.signOut();
      showAuthError("Usuario no autorizado o desactivado en admin_users.");
      return false;
    }

    showAuthError("");
    $("auth-view").classList.add("hidden");
    $("app-view").classList.remove("hidden");
    resetInactivity();
    await loadCurrentTab(true);
    return true;
  }

  async function handleLogout() {
    if (state.inactivityTimer) clearTimeout(state.inactivityTimer);
    await sb.auth.signOut();
    state.mfaFactorId = null;
    clearNode($("ordenes-list"));
    clearNode($("solicitudes-list"));
    clearNode($("servicios-list"));
    clearNode($("logs-list"));
    closeModal();
    $("app-view").classList.add("hidden");
    $("auth-view").classList.remove("hidden");
    $("mfa-form").classList.add("hidden");
    $("login-form").classList.remove("hidden");
    $("mfa-code").value = "";
    $("login-password").value = "";
  }

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    showAuthError("");
    const email = $("login-email").value.trim();
    const password = $("login-password").value;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      showAuthError("Credenciales inválidas.");
      return;
    }
    await verifyAdminAndEnter();
  });

  $("mfa-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    showAuthError("");
    const code = $("mfa-code").value.trim();
    if (!state.mfaFactorId || !/^\d{6}$/.test(code)) {
      showAuthError("Ingresa un código numérico de 6 dígitos.");
      return;
    }
    const { error } = await sb.auth.mfa.challengeAndVerify({
      factorId: state.mfaFactorId,
      code,
    });
    if (error) {
      showAuthError("Código MFA incorrecto o expirado.");
      return;
    }
    await verifyAdminAndEnter();
  });

  $("mfa-cancel").addEventListener("click", handleLogout);
  $("btn-logout").addEventListener("click", handleLogout);
  $("btn-refresh").addEventListener("click", () => loadCurrentTab(true));
  $("modal-close").addEventListener("click", closeModal);
  $("modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("modal-backdrop")) closeModal();
  });

  // --- Navegación ---
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const tab = btn.dataset.tab;
      state.activeTab = tab;
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.classList.toggle("hidden", p.id !== `tab-${tab}`);
      });
      await loadCurrentTab(true);
    });
  });

  async function loadCurrentTab(reset = false) {
    if (state.activeTab === "ordenes") return loadOrdenes(reset);
    if (state.activeTab === "solicitudes") return loadSolicitudes(reset);
    if (state.activeTab === "servicios") return loadServicios();
    if (state.activeTab === "logs") return loadLogs(reset);
  }

  // --- Chips helpers ---
  function renderChips(containerId, options, activeValue, onSelect) {
    const row = $(containerId);
    clearNode(row);
    options.forEach((opt) => {
      const btn = el("button", `chip${opt.value === activeValue ? " active" : ""}`, opt.label);
      btn.type = "button";
      btn.addEventListener("click", () => onSelect(opt.value));
      row.appendChild(btn);
    });
  }

  // =========================================================================
  // MÓDULO 1: ÓRDENES DE TALLER + EVIDENCIAS
  // =========================================================================
  function renderOrdenFilters() {
    const opts = [
      { value: "activas", label: "Activas" },
      ...ORDER_STATES.map((s) => ({ value: s, label: s })),
      { value: "archivadas", label: "Archivadas" },
    ];
    renderChips("ordenes-filters", opts, state.ordenes.filter, (val) => {
      state.ordenes.filter = val;
      renderOrdenFilters();
      loadOrdenes(true);
    });
  }

  async function loadOrdenes(reset = false) {
    if (reset) {
      state.ordenes.offset = 0;
      state.ordenes.items = [];
    }
    const from = state.ordenes.offset;
    const to = from + PAGE_SIZE - 1;

    let query = sb
      .from("ordenes_taller")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (state.ordenes.filter === "archivadas") {
      query = query.eq("archivada", true);
    } else if (state.ordenes.filter === "activas") {
      query = query.eq("archivada", false);
    } else {
      query = query.eq("archivada", false).eq("estado", state.ordenes.filter);
    }

    const q = state.ordenes.search.trim();
    if (q) {
      query = query.or(
        `codigo_seguimiento.ilike.%${q}%,cliente_nombre.ilike.%${q}%,equipo.ilike.%${q}%`,
      );
    }

    const { data, error } = await query;
    if (error) {
      toast("Error cargando órdenes");
      return;
    }

    const rows = data ?? [];
    state.ordenes.items.push(...rows);
    state.ordenes.offset += rows.length;
    state.ordenes.hasMore = rows.length === PAGE_SIZE;

    renderOrdenes();
  }

  function renderOrdenes() {
    const list = $("ordenes-list");
    clearNode(list);
    if (!state.ordenes.items.length) {
      list.appendChild(el("p", "card-meta", "Sin órdenes en este filtro."));
    }

    state.ordenes.items.forEach((o) => {
      const card = el("article", "card");
      const header = el("div", "card-header");
      const left = el("div");
      left.appendChild(el("div", "card-title", `${o.codigo_seguimiento} — ${o.equipo}`));
      left.appendChild(el("div", "card-meta", `${o.cliente_nombre} • ${formatDate(o.created_at)}`));
      header.appendChild(left);
      header.appendChild(el("span", `badge badge-${o.estado}`, o.estado));
      card.appendChild(header);

      card.appendChild(el("p", "card-text", o.problema_reportado));
      if (o.costo_estimado !== null && o.costo_estimado !== undefined) {
        card.appendChild(el("div", "card-meta", `Costo estimado: $${Number(o.costo_estimado).toFixed(2)}`));
      }

      const actions = el("div", "card-actions");
      const btnDetail = el("button", "btn btn-sm btn-primary", "Gestionar");
      btnDetail.type = "button";
      btnDetail.addEventListener("click", () => openOrdenDetail(o));
      actions.appendChild(btnDetail);

      if (o.cliente_telefono) {
        const waBtn = el("a", "btn btn-sm btn-success", "WhatsApp");
        const phone = o.cliente_telefono.replace(/\D/g, "");
        const msg = encodeURIComponent(
          `Hola ${o.cliente_nombre}, actualización de tu equipo (${o.equipo}) código ${o.codigo_seguimiento}: estado ${o.estado.toUpperCase()}.`,
        );
        waBtn.href = `https://wa.me/${phone}?text=${msg}`;
        waBtn.target = "_blank";
        waBtn.rel = "noopener noreferrer";
        actions.appendChild(waBtn);
      }

      card.appendChild(actions);
      list.appendChild(card);
    });

    $("ordenes-load-more").classList.toggle("hidden", !state.ordenes.hasMore);
  }

  function openNewOrdenModal() {
    openModal("Nueva Orden de Taller", (body) => {
      const form = el("form", "stack");

      const fNombre = makeField("Nombre del cliente *", "text", "Ej. Juan Pérez", true);
      const fTel = makeField("Teléfono / WhatsApp", "tel", "Ej. 521234567890", false);
      const fEmail = makeField("Correo electrónico", "email", "cliente@correo.com", false);
      const fEquipo = makeField("Equipo *", "text", "Ej. Laptop HP Pavilion", true);
      const fProb = makeTextareaField("Problema reportado *", "Describe la falla...", true);
      const fCosto = makeField("Costo estimado (MXN)", "number", "0.00", false);
      fCosto.input.step = "0.01";

      const submit = el("button", "btn btn-primary btn-block", "Crear Orden");
      submit.type = "submit";

      form.append(
        fNombre.wrap,
        fTel.wrap,
        fEmail.wrap,
        fEquipo.wrap,
        fProb.wrap,
        fCosto.wrap,
        submit,
      );

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        submit.disabled = true;
        const payload = {
          codigo_seguimiento: "",
          cliente_nombre: fNombre.input.value.trim(),
          cliente_telefono: fTel.input.value.trim() || null,
          cliente_email: fEmail.input.value.trim() || null,
          equipo: fEquipo.input.value.trim(),
          problema_reportado: fProb.input.value.trim(),
          costo_estimado: fCosto.input.value ? Number(fCosto.input.value) : null,
        };

        const { data, error } = await sb
          .from("ordenes_taller")
          .insert([payload])
          .select()
          .single();

        submit.disabled = false;
        if (error) {
          toast("Error al crear orden");
          return;
        }
        toast(`Orden creada: ${data.codigo_seguimiento}`);
        closeModal();
        loadOrdenes(true);
      });

      body.appendChild(form);
    });
  }

  function openOrdenDetail(orden) {
    openModal(`Orden ${orden.codigo_seguimiento}`, (body) => {
      const copyBtn = el("button", "btn btn-sm btn-ghost", `Copiar código: ${orden.codigo_seguimiento}`);
      copyBtn.type = "button";
      copyBtn.addEventListener("click", async () => {
        await navigator.clipboard?.writeText(orden.codigo_seguimiento);
        toast("Código copiado");
      });
      body.appendChild(copyBtn);

      const info = el("div", "card-meta", `${orden.cliente_nombre} • ${orden.equipo}`);
      body.appendChild(info);

      const form = el("form", "stack");
      const fEstado = makeSelectField("Estado", ORDER_STATES, orden.estado);
      const fNotas = makeTextareaField("Notas del técnico", "Diagnóstico / avances...", false);
      fNotas.input.value = orden.notas_tecnico ?? "";
      const fCosto = makeField("Costo estimado", "number", "0.00", false);
      fCosto.input.step = "0.01";
      fCosto.input.value = orden.costo_estimado ?? "";

      const saveBtn = el("button", "btn btn-primary btn-block", "Guardar Cambios");
      saveBtn.type = "submit";

      const archiveBtn = el(
        "button",
        "btn btn-danger btn-block",
        orden.archivada ? "Desarchivar Orden" : "Archivar Orden",
      );
      archiveBtn.type = "button";
      archiveBtn.addEventListener("click", async () => {
        const { error } = await sb
          .from("ordenes_taller")
          .update({ archivada: !orden.archivada })
          .eq("id", orden.id);
        if (error) {
          toast("Error al archivar");
          return;
        }
        toast(orden.archivada ? "Orden restaurada" : "Orden archivada");
        closeModal();
        loadOrdenes(true);
      });

      form.append(fEstado.wrap, fNotas.wrap, fCosto.wrap, saveBtn, archiveBtn);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        saveBtn.disabled = true;
        const { error } = await sb
          .from("ordenes_taller")
          .update({
            estado: fEstado.input.value,
            notas_tecnico: fNotas.input.value.trim() || null,
            costo_estimado: fCosto.input.value ? Number(fCosto.input.value) : null,
          })
          .eq("id", orden.id);

        saveBtn.disabled = false;
        if (error) {
          toast("Error guardando orden");
          return;
        }
        toast("Orden actualizada");
        closeModal();
        loadOrdenes(true);
      });

      body.appendChild(form);

      // Sección de Evidencias Fotográficas
      const evTitle = el("h3", "card-title", "Evidencias del equipo");
      const photoBtn = el("button", "btn btn-ghost btn-block", "📷 Tomar / Subir Foto");
      photoBtn.type = "button";
      const grid = el("div", "evidence-grid");

      photoBtn.addEventListener("click", () => captureAndUploadEvidence(orden.id, grid));
      body.append(evTitle, photoBtn, grid);
      loadEvidences(orden.id, grid);
    });
  }

  async function loadEvidences(ordenId, grid) {
    clearNode(grid);
    const { data, error } = await sb
      .from("orden_evidencias")
      .select("id, storage_path, created_at")
      .eq("orden_id", ordenId)
      .order("created_at", { ascending: false });

    if (error || !data?.length) {
      grid.appendChild(el("span", "card-meta", "Sin fotos registradas."));
      return;
    }

    for (const ev of data) {
      const { data: signed } = await sb.storage
        .from("evidencias-taller")
        .createSignedUrl(ev.storage_path, 300);
      if (signed?.signedUrl) {
        const img = el("img", "evidence-img");
        img.src = signed.signedUrl;
        img.alt = "Evidencia de equipo";
        grid.appendChild(img);
      }
    }
  }

  async function compressImageDataUrl(dataUrl, maxDim = 1280) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Error comprimiendo imagen"))),
          "image/jpeg",
          0.78,
        );
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function getPhotoDataUrl() {
    const capCamera = window.Capacitor?.Plugins?.Camera;
    if (capCamera) {
      const photo = await capCamera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: "dataUrl",
        source: "CAMERA",
      });
      return photo.dataUrl;
    }

    return new Promise((resolve, reject) => {
      const input = $("fallback-camera-input");
      input.value = "";
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return reject(new Error("Cancelado"));
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  async function captureAndUploadEvidence(ordenId, grid) {
    try {
      const dataUrl = await getPhotoDataUrl();
      toast("Subiendo evidencia...");
      const blob = await compressImageDataUrl(dataUrl);
      const path = `${ordenId}/${Date.now()}.jpg`;

      const { error: upErr } = await sb.storage
        .from("evidencias-taller")
        .upload(path, blob, { contentType: "image/jpeg" });

      if (upErr) {
        toast("Error subiendo foto");
        return;
      }

      const { error: dbErr } = await sb
        .from("orden_evidencias")
        .insert([{ orden_id: ordenId, storage_path: path }]);

      if (dbErr) {
        toast("Error registrando evidencia");
        return;
      }
      toast("Foto guardada");
      loadEvidences(ordenId, grid);
    } catch {
      // Cancelado por el usuario
    }
  }

  $("btn-new-orden").addEventListener("click", openNewOrdenModal);
  $("ordenes-load-more").addEventListener("click", () => loadOrdenes(false));
  $("ordenes-search").addEventListener("input", (e) => {
    state.ordenes.search = e.target.value;
    loadOrdenes(true);
  });

  // =========================================================================
  // MÓDULO 2: SOLICITUDES DE CONTACTO
  // =========================================================================
  function renderSolicitudFilters() {
    const opts = [
      { value: "todas", label: "Todas" },
      ...SOLICITUD_STATES.map((s) => ({ value: s, label: s })),
    ];
    renderChips("solicitudes-filters", opts, state.solicitudes.filter, (val) => {
      state.solicitudes.filter = val;
      renderSolicitudFilters();
      loadSolicitudes(true);
    });
  }

  async function loadSolicitudes(reset = false) {
    if (reset) {
      state.solicitudes.offset = 0;
      state.solicitudes.items = [];
    }
    const from = state.solicitudes.offset;
    const to = from + PAGE_SIZE - 1;

    let query = sb
      .from("solicitudes_contacto")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (state.solicitudes.filter !== "todas") {
      query = query.eq("estado", state.solicitudes.filter);
    }

    const { data, error } = await query;
    if (error) {
      toast("Error cargando solicitudes");
      return;
    }

    const rows = data ?? [];
    state.solicitudes.items.push(...rows);
    state.solicitudes.offset += rows.length;
    state.solicitudes.hasMore = rows.length === PAGE_SIZE;

    renderSolicitudes();
  }

  function renderSolicitudes() {
    const list = $("solicitudes-list");
    clearNode(list);
    if (!state.solicitudes.items.length) {
      list.appendChild(el("p", "card-meta", "Sin solicitudes."));
    }

    state.solicitudes.items.forEach((s) => {
      const card = el("article", "card");
      const header = el("div", "card-header");
      const left = el("div");
      left.appendChild(el("div", "card-title", `${s.nombre} (${s.origen})`));
      left.appendChild(el("div", "card-meta", `${s.contacto} • ${formatDate(s.created_at)}`));
      header.appendChild(left);
      header.appendChild(el("span", `badge badge-${s.estado}`, s.estado));
      card.appendChild(header);

      if (s.servicio || s.tipo_equipo) {
        card.appendChild(
          el("div", "card-meta", [s.servicio, s.tipo_equipo].filter(Boolean).join(" | ")),
        );
      }
      card.appendChild(el("p", "card-text", s.mensaje));
      if (s.notas_admin) {
        card.appendChild(el("div", "card-meta", `Nota: ${s.notas_admin}`));
      }

      const actions = el("div", "card-actions");
      const btnEdit = el("button", "btn btn-sm btn-primary", "Atender / Notas");
      btnEdit.type = "button";
      btnEdit.addEventListener("click", () => openSolicitudModal(s));
      actions.appendChild(btnEdit);

      if (s.contacto && !s.contacto.includes("@")) {
        const wa = el("a", "btn btn-sm btn-success", "WhatsApp");
        wa.href = `https://wa.me/${s.contacto.replace(/\D/g, "")}`;
        wa.target = "_blank";
        wa.rel = "noopener noreferrer";
        actions.appendChild(wa);
      }

      card.appendChild(actions);
      list.appendChild(card);
    });

    $("solicitudes-load-more").classList.toggle("hidden", !state.solicitudes.hasMore);
  }

  function openSolicitudModal(sol) {
    openModal(`Solicitud: ${sol.nombre}`, (body) => {
      const form = el("form", "stack");
      const fEstado = makeSelectField("Estado", SOLICITUD_STATES, sol.estado);
      const fNotas = makeTextareaField("Notas internas (notas_admin)", "Seguimiento...", false);
      fNotas.input.value = sol.notas_admin ?? "";
      const save = el("button", "btn btn-primary btn-block", "Guardar");
      save.type = "submit";

      form.append(fEstado.wrap, fNotas.wrap, save);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        save.disabled = true;
        const { error } = await sb
          .from("solicitudes_contacto")
          .update({
            estado: fEstado.input.value,
            notas_admin: fNotas.input.value.trim() || null,
          })
          .eq("id", sol.id);

        save.disabled = false;
        if (error) {
          toast("Error actualizando solicitud");
          return;
        }
        toast("Solicitud actualizada");
        closeModal();
        loadSolicitudes(true);
      });
      body.appendChild(form);
    });
  }

  $("solicitudes-load-more").addEventListener("click", () => loadSolicitudes(false));

  // =========================================================================
  // MÓDULO 3: SERVICIOS
  // =========================================================================
  function renderServicioFilters() {
    const opts = [
      { value: "todos", label: "Todos" },
      ...SERVICE_CATEGORIES.map((c) => ({ value: c, label: c })),
    ];
    renderChips("servicios-filters", opts, state.servicios.filter, (val) => {
      state.servicios.filter = val;
      renderServicioFilters();
      loadServicios();
    });
  }

  async function loadServicios() {
    let query = sb.from("servicios").select("*").order("categoria").order("nombre");
    if (state.servicios.filter !== "todos") {
      query = query.eq("categoria", state.servicios.filter);
    }
    const { data, error } = await query;
    if (error) {
      toast("Error cargando servicios");
      return;
    }
    state.servicios.items = data ?? [];
    renderServicios();
  }

  function renderServicios() {
    const list = $("servicios-list");
    clearNode(list);
    state.servicios.items.forEach((srv) => {
      const card = el("article", "card");
      const header = el("div", "card-header");
      const left = el("div");
      left.appendChild(el("div", "card-title", srv.nombre));
      left.appendChild(
        el(
          "div",
          "card-meta",
          `${srv.categoria} • ${srv.precio_base !== null ? `$${Number(srv.precio_base).toFixed(2)}` : "Cotizar"}`,
        ),
      );
      header.appendChild(left);
      header.appendChild(
        el("span", `badge badge-${srv.activo ? "activo" : "inactivo"}`, srv.activo ? "Activo" : "Oculto"),
      );
      card.appendChild(header);
      card.appendChild(el("p", "card-text", srv.descripcion));

      const actions = el("div", "card-actions");
      const toggleBtn = el(
        "button",
        `btn btn-sm ${srv.activo ? "btn-danger" : "btn-success"}`,
        srv.activo ? "Desactivar" : "Activar",
      );
      toggleBtn.type = "button";
      toggleBtn.addEventListener("click", async () => {
        const { error } = await sb
          .from("servicios")
          .update({ activo: !srv.activo })
          .eq("id", srv.id);
        if (error) {
          toast("Error actualizando servicio");
          return;
        }
        loadServicios();
      });

      const editBtn = el("button", "btn btn-sm btn-primary", "Editar");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => openServicioModal(srv));

      actions.append(editBtn, toggleBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function openServicioModal(srv = null) {
    openModal(srv ? "Editar Servicio" : "Nuevo Servicio", (body) => {
      const form = el("form", "stack");
      const fCat = makeSelectField("Categoría", SERVICE_CATEGORIES, srv?.categoria ?? "taller");
      const fNombre = makeField("Nombre *", "text", "Ej. Mantenimiento preventivo", true);
      fNombre.input.value = srv?.nombre ?? "";
      const fPrecio = makeField("Precio base (MXN)", "number", "0.00", false);
      fPrecio.input.step = "0.01";
      fPrecio.input.value = srv?.precio_base ?? "";
      const fDesc = makeTextareaField("Descripción *", "Detalle del servicio...", true);
      fDesc.input.value = srv?.descripcion ?? "";

      const save = el("button", "btn btn-primary btn-block", "Guardar Servicio");
      save.type = "submit";
      form.append(fCat.wrap, fNombre.wrap, fPrecio.wrap, fDesc.wrap, save);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        save.disabled = true;
        const payload = {
          categoria: fCat.input.value,
          nombre: fNombre.input.value.trim(),
          precio_base: fPrecio.input.value ? Number(fPrecio.input.value) : null,
          descripcion: fDesc.input.value.trim(),
        };

        const { error } = srv
          ? await sb.from("servicios").update(payload).eq("id", srv.id)
          : await sb.from("servicios").insert([{ ...payload, activo: true }]);

        save.disabled = false;
        if (error) {
          toast("Error guardando servicio");
          return;
        }
        toast("Servicio guardado");
        closeModal();
        loadServicios();
      });

      body.appendChild(form);
    });
  }

  $("btn-new-servicio").addEventListener("click", () => openServicioModal(null));

  // =========================================================================
  // MÓDULO 4: LOGS DE NOTIFICACIONES (CON REINTENTO) Y AUDITORÍA
  // =========================================================================
  $("subtab-notif").addEventListener("click", () => {
    state.logs.subtab = "notif";
    $("subtab-notif").classList.add("active");
    $("subtab-audit").classList.remove("active");
    loadLogs(true);
  });

  $("subtab-audit").addEventListener("click", () => {
    state.logs.subtab = "audit";
    $("subtab-audit").classList.add("active");
    $("subtab-notif").classList.remove("active");
    loadLogs(true);
  });

  async function loadLogs(reset = false) {
    if (reset) {
      state.logs.offset = 0;
      state.logs.items = [];
    }
    const from = state.logs.offset;
    const to = from + PAGE_SIZE - 1;
    const table = state.logs.subtab === "notif" ? "notificaciones_log" : "admin_audit_log";

    const { data, error } = await sb
      .from(table)
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      toast("Error cargando logs");
      return;
    }

    const rows = data ?? [];
    state.logs.items.push(...rows);
    state.logs.offset += rows.length;
    state.logs.hasMore = rows.length === PAGE_SIZE;

    renderLogs();
  }

  function renderLogs() {
    const list = $("logs-list");
    clearNode(list);
    if (!state.logs.items.length) {
      list.appendChild(el("p", "card-meta", "Sin registros."));
    }

    if (state.logs.subtab === "notif") {
      state.logs.items.forEach((n) => {
        const card = el("article", "card");
        const header = el("div", "card-header");
        const left = el("div");
        left.appendChild(el("div", "card-title", `${n.canal.toUpperCase()} → ${n.destinatario}`));
        left.appendChild(
          el("div", "card-meta", `Intentos: ${n.intentos} • ${formatDate(n.created_at)}`),
        );
        header.appendChild(left);
        header.appendChild(el("span", `badge badge-${n.estado}`, n.estado));
        card.appendChild(header);

        card.appendChild(el("div", "card-meta", `Evento: ${n.evento_id}`));
        if (n.error_detalle) {
          card.appendChild(el("p", "error-text", n.error_detalle));
        }

        if (n.estado === "fallido") {
          const retryBtn = el("button", "btn btn-sm btn-primary", "Reintentar envío");
          retryBtn.type = "button";
          retryBtn.addEventListener("click", async () => {
            retryBtn.disabled = true;
            const { data, error } = await sb.functions.invoke("retry-notification", {
              body: { log_id: n.id },
            });
            retryBtn.disabled = false;
            if (error || !data?.ok) {
              toast("No se pudo reenviar la notificación");
              return;
            }
            toast("Notificación reenviada");
            loadLogs(true);
          });
          card.appendChild(retryBtn);
        }

        list.appendChild(card);
      });
    } else {
      state.logs.items.forEach((a) => {
        const card = el("article", "card");
        const header = el("div", "card-header");
        header.appendChild(el("div", "card-title", `${a.accion} en ${a.tabla}`));
        header.appendChild(el("div", "card-meta", formatDate(a.created_at)));
        card.appendChild(header);
        card.appendChild(el("div", "card-meta", `Registro: ${a.registro_id}`));
        list.appendChild(card);
      });
    }

    $("logs-load-more").classList.toggle("hidden", !state.logs.hasMore);
  }

  $("logs-load-more").addEventListener("click", () => loadLogs(false));

  // --- Form builders ---
  function makeField(labelText, type, placeholder, required) {
    const wrap = el("label", "field");
    wrap.appendChild(el("span", null, labelText));
    const input = el("input");
    input.type = type;
    if (placeholder) input.placeholder = placeholder;
    if (required) input.required = true;
    wrap.appendChild(input);
    return { wrap, input };
  }

  function makeTextareaField(labelText, placeholder, required) {
    const wrap = el("label", "field");
    wrap.appendChild(el("span", null, labelText));
    const input = el("textarea");
    if (placeholder) input.placeholder = placeholder;
    if (required) input.required = true;
    wrap.appendChild(input);
    return { wrap, input };
  }

  function makeSelectField(labelText, options, current) {
    const wrap = el("label", "field");
    wrap.appendChild(el("span", null, labelText));
    const input = el("select");
    options.forEach((optVal) => {
      const opt = el("option", null, optVal);
      opt.value = optVal;
      if (optVal === current) opt.selected = true;
      input.appendChild(opt);
    });
    wrap.appendChild(input);
    return { wrap, input };
  }

  // --- Inicialización ---
  renderOrdenFilters();
  renderSolicitudFilters();
  renderServicioFilters();

  sb.auth.getSession().then(({ data }) => {
    if (data?.session) {
      verifyAdminAndEnter();
    }
  });
})();
