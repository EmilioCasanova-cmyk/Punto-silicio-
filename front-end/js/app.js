/* ============================================================
   PUNTO SILICIO LA CRUZ — LÓGICA PRINCIPAL (Punto Silicio OS)
   Sin dependencias externas: revelado con IntersectionObserver.
   ============================================================ */

// =========================================================================
// 0. ARRANQUE, REVELADO PROGRESIVO Y MICRO-REACCIONES DE LA MASCOTA
// =========================================================================
function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// --- Utilidades de motion (transitions.dev) -------------------------
const MOTION_MODAL_CLOSE_MS = 160;

function openDialog(modal) {
  if (!modal || !modal.classList) return;
  if (modal._closeTimer) {
    clearTimeout(modal._closeTimer);
    modal._closeTimer = null;
  }
  modal.classList.remove('hidden', 'is-closing');
  modal.classList.add('flex');
  void modal.offsetWidth;
  modal.classList.add('is-open');
}

function closeDialog(modal, afterClose) {
  if (!modal || !modal.classList) {
    afterClose?.();
    return;
  }
  const finish = () => {
    modal.classList.remove('is-open', 'is-closing', 'flex');
    modal.classList.add('hidden');
    afterClose?.();
  };
  if (modal.classList.contains('hidden')) {
    afterClose?.();
    return;
  }
  if (prefersReducedMotion()) {
    finish();
    return;
  }
  modal.classList.remove('is-open');
  modal.classList.add('is-closing');
  if (modal._closeTimer) clearTimeout(modal._closeTimer);
  modal._closeTimer = setTimeout(() => {
    modal._closeTimer = null;
    finish();
  }, MOTION_MODAL_CLOSE_MS);
}

function shakeField(el) {
  if (!el || !el.classList) return;
  el.classList.add('is-error');
  el.classList.remove('is-shaking');
  void el.offsetWidth;
  el.classList.add('is-shaking');
  clearTimeout(el._shakeTimer);
  el._shakeTimer = setTimeout(() => el.classList.remove('is-shaking'), 320);
  clearTimeout(el._errorTimer);
  el._errorTimer = setTimeout(() => el.classList.remove('is-error'), 3000);
}

function clearFieldError(el) {
  if (!el || !el.classList) return;
  clearTimeout(el._errorTimer);
  clearTimeout(el._shakeTimer);
  el.classList.remove('is-error', 'is-shaking');
}

function pulseValue(el) {
  if (!el || !el.classList || prefersReducedMotion()) return;
  el.classList.remove('t-value-swap');
  void el.offsetWidth;
  el.classList.add('t-value-swap');
}

function markCopied(btn) {
  if (!btn || !btn.classList) return;
  btn.classList.add('is-copied');
  clearTimeout(btn._copyTimer);
  btn._copyTimer = setTimeout(() => btn.classList.remove('is-copied'), 1500);
}

function setSubmitLoading(btn, state) {
  if (!btn) return;
  if (btn.dataset) btn.dataset.state = state;
  if (btn.setAttribute) {
    btn.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  }
}

function positionTabPill(bar, animate = true) {
  if (!bar || typeof bar.querySelector !== 'function') return;
  const pill = bar.querySelector('.t-tabs-pill');
  const active =
    bar.querySelector('.os-tab.is-active') ||
    bar.querySelector('.os-tab[aria-pressed="true"]');
  if (!pill || !active || typeof bar.getBoundingClientRect !== 'function') return;
  const barRect = bar.getBoundingClientRect();
  const tabRect = active.getBoundingClientRect();
  const x = tabRect.left - barRect.left - (bar.clientLeft || 0);
  const y = tabRect.top - barRect.top - (bar.clientTop || 0);
  if (!animate || prefersReducedMotion()) {
    const prev = pill.style.transition;
    pill.style.transition = 'none';
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.width = `${tabRect.width}px`;
    pill.style.height = `${tabRect.height}px`;
    void pill.offsetWidth;
    pill.style.transition = prev;
  } else {
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.width = `${tabRect.width}px`;
    pill.style.height = `${tabRect.height}px`;
  }
}

function petReact(el, alt = false) {
  if (!el || !el.classList || prefersReducedMotion()) return;
  clearTimeout(el._petTimer);
  el.classList.remove('pet-react', 'pet-react--alt');
  el.classList.add(alt ? 'pet-react--alt' : 'pet-react');
  el._petTimer = setTimeout(() => {
    el.classList.remove('pet-react', 'pet-react--alt');
  }, 240);
}

function initReveal() {
  if (typeof document.querySelectorAll !== 'function') return;
  const items = Array.from(document.querySelectorAll('.reveal'));
  if (!items.length) return;

  const Observer = window.IntersectionObserver;
  if (prefersReducedMotion() || typeof Observer !== 'function') {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new Observer(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
  );
  items.forEach((el) => observer.observe(el));
}

function trapFocus(event, modal) {
  if (typeof modal.querySelectorAll !== 'function') return;
  const focusable = Array.from(
    modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onDocumentKeydown(event) {
  const status = document.getElementById('action-status-modal');
  const statusOpen = Boolean(status && !status.classList.contains('hidden'));
  const contact = document.getElementById('contact-modal');
  const contactOpen = Boolean(contact && !contact.classList.contains('hidden'));

  if (event.key === 'Escape') {
    if (statusOpen) {
      event.preventDefault();
      closeActionModal();
    } else if (contactOpen) {
      event.preventDefault();
      closeContactModal();
    }
    return;
  }

  if (event.key === 'Tab') {
    if (statusOpen) trapFocus(event, status);
    else if (contactOpen) trapFocus(event, contact);
  }
}

function initApp() {
  window.lucide?.createIcons?.();

  const contactModal = document.getElementById('contact-modal');
  if (contactModal) {
    contactModal.addEventListener('click', (e) => {
      if (e.target === contactModal) closeContactModal();
    });
  }
  document.addEventListener('keydown', onDocumentKeydown);
  document.addEventListener('touchstart', () => {}, { passive: true });

  ['modal-name', 'modal-contact', 'modal-details'].forEach((id) => {
    const field = document.getElementById(id);
    field?.addEventListener?.('input', () => clearFieldError(field));
  });

  updateDiagnosticOutput();
  setWebLabState('after', false);
  const tabBar = document.querySelector?.('.os-tabs');
  if (tabBar) {
    window.addEventListener?.('resize', () => positionTabPill(tabBar, false));
  }
  initReveal();
}

// =========================================================================
// 1. SIMULADOR INTERACTIVO DE DIAGNÓSTICO RÁPIDO
// =========================================================================
let simState = {
  device: 'Laptop',
  symptom: 'calienta'
};

let simPetAlt = false;

const diagnosticRules = {
  calienta: {
    Laptop: {
      title: 'Mantenimiento Preventivo Laptop + Pasta Térmica',
      price: '₡15.000',
      time: 'Tiempo est.: Mismo día / 24h',
      desc: 'Limpieza interna profunda de disipador y turbina, más cambio de pasta térmica de alto rendimiento para reducir temperaturas.',
      msg: 'Hola Punto Silicio La Cruz, tengo una Laptop que se calienta mucho y suena el ventilador. Me interesa el Mantenimiento Preventivo (₡15.000).'
    },
    'PC de Torre': {
      title: 'Mantenimiento Preventivo PC de Torre',
      price: '₡18.000',
      time: 'Tiempo est.: Mismo día / 24h',
      desc: 'Limpieza profunda de gabinete, ventiladores, fuente de poder y renovación de pasta térmica en procesador.',
      msg: 'Hola Punto Silicio La Cruz, tengo una PC de Torre que se calienta bastante. Me interesa el Mantenimiento Preventivo (₡18.000).'
    }
  },
  lenta: {
    Laptop: {
      title: 'Optimización de Software + Evaluación SSD/RAM',
      price: 'Desde ₡8.000 (Diagnóstico abonable)',
      time: 'Tiempo est.: 24h',
      desc: 'Depuración del sistema operativo, eliminación de malware y revisión de salud del disco para evaluar mejora a SSD.',
      msg: 'Hola Punto Silicio La Cruz, mi Laptop va muy lenta y tarda en encender. Quisiera coordinar una revisión y optimización.'
    },
    'PC de Torre': {
      title: 'Optimización de Sistema + Evaluación Hardware',
      price: 'Desde ₡8.000 (Diagnóstico abonable)',
      time: 'Tiempo est.: 24h',
      desc: 'Ajuste de arranque, limpieza de procesos pesados y verificación de almacenamiento y memoria RAM.',
      msg: 'Hola Punto Silicio La Cruz, mi PC de Torre está muy lenta. Quisiera coordinar una revisión de software y almacenamiento.'
    }
  },
  bisagra: {
    Laptop: {
      title: 'Reconstrucción Estructural de Bisagras',
      price: 'Cotización según modelo',
      time: 'Tiempo est.: 24h - 48h',
      desc: 'Reconstrucción de anclajes plásticos internos con resina de alta resistencia y calibración de tensión de bisagras.',
      msg: 'Hola Punto Silicio La Cruz, necesito cotizar la reparación/reconstrucción de bisagras para mi Laptop.'
    },
    'PC de Torre': {
      title: 'Ajuste Estructural de Gabinete / Puertos',
      price: '₡8.000 (Diagnóstico abonable)',
      time: 'Tiempo est.: 24h',
      desc: 'Revisión y fijación de paneles, soportes internos, bahías de disco o conectores frontales del gabinete.',
      msg: 'Hola Punto Silicio La Cruz, necesito revisar un daño físico en el gabinete/puertos de mi PC de Torre.'
    }
  },
  no_enciende: {
    Laptop: {
      title: 'Diagnóstico Técnico con Multímetro',
      price: '₡8.000 (Abonable a reparación)',
      time: 'Tiempo est.: 24h - 48h',
      desc: 'Medición de cargador, etapa de entrada de voltaje, batería, memoria RAM y salida de video.',
      msg: 'Hola Punto Silicio La Cruz, mi Laptop no enciende / no da imagen. Me gustaría agendar el Diagnóstico Técnico (₡8.000).'
    },
    'PC de Torre': {
      title: 'Diagnóstico Técnico con Multímetro',
      price: '₡8.000 (Abonable a reparación)',
      time: 'Tiempo est.: 24h - 48h',
      desc: 'Prueba de voltajes de fuente de poder, placa base, módulos RAM y tarjeta gráfica.',
      msg: 'Hola Punto Silicio La Cruz, mi PC de Torre no enciende / no da video. Quisiera agendar el Diagnóstico Técnico (₡8.000).'
    }
  }
};

function selectSimDevice(device) {
  simState.device = device;
  document.querySelectorAll('.sim-device-btn').forEach((btn) => {
    const on = btn.dataset.device === device;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  updateDiagnosticOutput();
}

function selectSimSymptom(symptom) {
  simState.symptom = symptom;
  document.querySelectorAll('.sim-symptom-btn').forEach((btn) => {
    const on = btn.dataset.symptom === symptom;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  updateDiagnosticOutput();
}

function updateDiagnosticOutput() {
  const planTitle = document.getElementById('sim-plan-title');
  if (!planTitle) return;
  const data = diagnosticRules[simState.symptom][simState.device];
  const priceEl = document.getElementById('sim-plan-price');
  const timeEl = document.getElementById('sim-time-badge');
  const descEl = document.getElementById('sim-plan-desc');
  const msgEl = document.getElementById('sim-ready-message');
  const changed = planTitle.textContent !== data.title;
  planTitle.textContent = data.title;
  if (priceEl) priceEl.textContent = data.price;
  if (timeEl) timeEl.textContent = data.time;
  if (descEl) descEl.textContent = data.desc;
  if (msgEl) msgEl.textContent = `"${data.msg}"`;
  if (changed) [planTitle, priceEl, timeEl, descEl, msgEl].forEach(pulseValue);
  petReact(document.querySelector?.('.os-sim__mascot'), simPetAlt);
  simPetAlt = !simPetAlt;
}

function copyDiagnosticMessage(btn) {
  const text = document.getElementById('sim-ready-message').textContent.replace(/^"|"$/g, '');
  copyTextToClipboard(text, 'Diagnóstico copiado. ¡Pégalo en nuestro Instagram!', btn);
}

function sendDiagnosticToModal() {
  const data = diagnosticRules[simState.symptom][simState.device];
  openContactModal(data.title, data.msg);
}

// =========================================================================
// 2. LABORATORIO INTERACTIVO "ANTES VS. DESPUÉS" HTML / CSS / JS
// =========================================================================
const LAB_BEFORE_HTML = `
  <div class="lab-error-panel">
    <div class="lab-error-line">
      <span>[Uncaught TypeError: Cannot read 'addEventListener']</span>
      <span>overflow-x!</span>
    </div>
    <div class="lab-overflow-sample">Menú desbordado fuera de pantalla en móvil • Texto sin contraste</div>
  </div>
  <div class="lab-broken-grid">
    <div class="lab-broken-box">Imagen rota (404)</div>
    <div class="lab-broken-box">Botón contacto sin acción</div>
  </div>
  <div class="lab-result-bad">Resultado: El visitante abandona la página en menos de 5 segundos.</div>
`;

const LAB_AFTER_HTML = `
  <div class="lab-site-head">
    <strong>NEGOCIO LOCAL CR</strong>
    <span class="os-badge">Menú Fluido ✓</span>
  </div>
  <div class="lab-site-hero">
    <span class="os-badge">100% Responsiva</span>
    <h5>Diseño Limpio y Rápido en Cualquier Pantalla</h5>
    <p>Sin desbordamientos, con tipografía legible y botones táctiles.</p>
  </div>
  <div class="lab-site-ok">
    <span>✓ 0 Errores en consola JS</span>
    <span>Carga &lt; 0.8s</span>
  </div>
`;

const LAB_CODE_BEFORE_HTML = `
  <div class="lab-code-card lab-code-card--bad">
    <span class="lab-code-card__title">HTML • Estructura Obsoleta</span>
    <p class="lab-code-card__text">Falta etiqueta viewport móvil, etiquetas sin jerarquía y enlaces rotos.</p>
  </div>
  <div class="lab-code-card lab-code-card--bad">
    <span class="lab-code-card__title">CSS • Maquetación Quebrada</span>
    <p class="lab-code-card__text">Anchos fijos en píxeles que provocan scroll horizontal y superposición de textos.</p>
  </div>
  <div class="lab-code-card lab-code-card--bad">
    <span class="lab-code-card__title">JavaScript • Scripts Bloqueados</span>
    <p class="lab-code-card__text">Errores en consola que impiden enviar formularios o abrir el menú móvil.</p>
  </div>
`;

const LAB_CODE_AFTER_HTML = `
  <div class="lab-code-card lab-code-card--good">
    <span class="lab-code-card__title">HTML5 • Semántica y SEO Técnico</span>
    <p class="lab-code-card__text">Meta viewport configurado, estructura accesible y etiquetas optimizadas para buscadores.</p>
  </div>
  <div class="lab-code-card lab-code-card--good">
    <span class="lab-code-card__title">CSS3 • Grid &amp; Flexbox Adaptable</span>
    <p class="lab-code-card__text">Eliminación de scroll horizontal y diseño fluido para celulares, tablets y monitores.</p>
  </div>
  <div class="lab-code-card lab-code-card--good">
    <span class="lab-code-card__title">JavaScript • Código Limpio y Modular</span>
    <p class="lab-code-card__text">Manejo seguro de eventos, validación de formularios y animaciones fluidas sin errores.</p>
  </div>
`;

function setWebLabState(state, animate = true) {
  const before = state === 'before';
  const btnBefore = document.getElementById('btn-lab-before');
  const btnAfter = document.getElementById('btn-lab-after');
  if (!btnBefore || !btnAfter) return;

  const urlBar = document.getElementById('lab-url-bar');
  const statusPill = document.getElementById('lab-status-pill');
  const canvas = document.getElementById('lab-browser-canvas');
  const heading = document.getElementById('lab-diag-heading');
  const score = document.getElementById('lab-lighthouse-score');
  const code = document.getElementById('lab-code-details');
  if (!urlBar || !statusPill || !canvas || !heading || !score || !code) return;

  btnBefore.classList.toggle('is-active', before);
  btnBefore.setAttribute('aria-pressed', String(before));
  btnAfter.classList.toggle('is-active', !before);
  btnAfter.setAttribute('aria-pressed', String(!before));

  const flip = (el) => {
    el.classList.toggle('is-before', before);
    el.classList.toggle('is-after', !before);
  };
  [statusPill, canvas, score].forEach(flip);

  urlBar.textContent = before
    ? 'http://sitio-desactualizado.cr • 4 Errores JS'
    : 'https://negocio-local.cr • Lighthouse: 99/100';
  statusPill.textContent = before ? 'CON FALLOS' : 'OPTIMIZADA';
  heading.textContent = before ? 'PROBLEMAS DETECTADOS EN AUDITORÍA' : 'INTERVENCIÓN APLICADA EN EL CÓDIGO';
  score.setAttribute('aria-label', before ? 'Puntaje Lighthouse 42 de 100' : 'Puntaje Lighthouse 99 de 100');
  score.innerHTML = before
    ? '<span class="lab-score-num">42</span><span class="lab-score-label">Score</span>'
    : '<span class="lab-score-num">99</span><span class="lab-score-label">Score</span>';
  canvas.innerHTML = before ? LAB_BEFORE_HTML : LAB_AFTER_HTML;
  code.innerHTML = before ? LAB_CODE_BEFORE_HTML : LAB_CODE_AFTER_HTML;

  const tabBar = btnBefore.closest?.('.os-tabs') || btnBefore.parentElement;
  if (tabBar) {
    if (tabBar.dataset) tabBar.dataset.state = before ? 'before' : 'after';
    positionTabPill(tabBar, animate);
  }

  petReact(document.querySelector?.('#laboratorio-web .os-mascot'), before);
}

// =========================================================================
// 3. MODAL DE CONTACTO Y UTILIDADES DE PORTAPAPELES
// =========================================================================
let contactModalOpener = null;

function openContactModal(preselectedService = 'Consulta General', prefilledDetails = '') {
  const modal = document.getElementById('contact-modal');
  if (!modal) return;
  const select = document.getElementById('modal-service');
  const detailsInput = document.getElementById('modal-details');
  const outputBox = document.getElementById('modal-output-box');

  if (outputBox) outputBox.classList.add('hidden');

  // Buscar coincidencia o agregar opción temporal si viene de botón específico
  let matched = false;
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].value.toLowerCase().includes(preselectedService.toLowerCase())) {
      select.selectedIndex = i;
      matched = true;
      break;
    }
  }
  if (!matched && preselectedService) {
    const opt = document.createElement('option');
    opt.value = preselectedService;
    opt.textContent = preselectedService;
    select.insertBefore(opt, select.firstChild);
    select.selectedIndex = 0;
  }

  if (prefilledDetails && detailsInput) {
    detailsInput.value = prefilledDetails;
  }

  contactModalOpener = document.activeElement ?? null;
  openDialog(modal);
  document.getElementById('modal-name')?.focus?.();
}

function closeContactModal() {
  const modal = document.getElementById('contact-modal');
  if (!modal) return;
  const opener = contactModalOpener;
  contactModalOpener = null;
  closeDialog(modal, () => opener?.focus?.());
}

let isSubmittingContacto = false;

async function handleFormGenerate(event) {
  event.preventDefault();
  if (isSubmittingContacto) return;

  const name = document.getElementById('modal-name').value.trim();
  const contact = document.getElementById('modal-contact').value.trim();
  const service = document.getElementById('modal-service').value;
  const equipmentEl = document.getElementById('modal-equipment');
  const equipment = equipmentEl ? equipmentEl.value : null;
  const details = document.getElementById('modal-details').value.trim();

  if (name.length < 2 || contact.length < 5 || details.length < 5) {
    if (name.length < 2) shakeField(document.getElementById('modal-name'));
    if (contact.length < 5) shakeField(document.getElementById('modal-contact'));
    if (details.length < 5) shakeField(document.getElementById('modal-details'));
    showToast('Completa nombre (mín. 2), contacto (mín. 5) y detalle (mín. 5)');
    return;
  }

  const equipmentLine = equipment ? `\nEquipo: ${equipment}` : '';
  const summary = `Hola @punto.silicio.la.cruz 👋\nNombre: ${name}\nTeléfono: ${contact}\nServicio: ${service}${equipmentLine}\nDetalle: ${details}\nUbicación: La Cruz, Guanacaste`;

  document.getElementById('modal-summary-text').textContent = summary;
  document.getElementById('modal-output-box').classList.remove('hidden');

  if (window.submitSolicitudContacto) {
    isSubmittingContacto = true;
    const submitBtn =
      document.querySelector?.('#contact-form button[type="submit"]') || null;
    setSubmitLoading(submitBtn, 'loading');
    let succeeded = false;
    try {
      const page = window.location.pathname.includes('taller')
        ? 'taller'
        : window.location.pathname.includes('web')
          ? 'web'
          : 'index';
      const result = await window.submitSolicitudContacto({
        origen: page,
        nombre: name,
        contacto: contact,
        servicio: service,
        tipo_equipo: equipment,
        mensaje: details,
      });
      if (result?.ok) {
        succeeded = true;
        showActionModal({
          title: 'Solicitud enviada',
          message: 'Tu solicitud fue enviada.',
          httpStatus: result.status ?? 201,
          ok: true,
        });
      } else if (result?.skipped) {
        succeeded = true;
        showActionModal({
          title: 'Resumen copiado',
          message: 'El registro en servidor no está activo; envíanos el resumen por Instagram.',
          httpStatus: null,
          ok: true,
        });
      } else {
        showActionModal({
          title: 'No se pudo enviar',
          message: 'No pudimos registrar tu solicitud; envíanos el resumen por Instagram.',
          httpStatus: result?.status ?? 0,
          ok: false,
        });
      }
    } catch (err) {
      showActionModal({
        title: 'No se pudo enviar',
        message: 'No pudimos registrar tu solicitud; envíanos el resumen por Instagram.',
        httpStatus: 0,
        ok: false,
      });
    } finally {
      isSubmittingContacto = false;
      if (submitBtn) {
        if (succeeded) {
          setSubmitLoading(submitBtn, 'done');
          clearTimeout(submitBtn._doneTimer);
          submitBtn._doneTimer = setTimeout(
            () => setSubmitLoading(submitBtn, 'idle'),
            1100,
          );
        } else {
          setSubmitLoading(submitBtn, 'idle');
        }
      }
    }
  }
}

function copyModalSummary(btn) {
  const summary = document.getElementById('modal-summary-text').textContent;
  copyTextToClipboard(summary, 'Resumen copiado. ¡Pégalo en nuestro Instagram!', btn);
}

function copyInstagram(btn) {
  copyTextToClipboard('@punto.silicio.la.cruz', 'Usuario @punto.silicio.la.cruz copiado', btn);
}

function copyTextToClipboard(text, successMsg, btn) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast(successMsg);
    markCopied(btn);
  } catch (err) {
    showToast('No se pudo copiar automáticamente');
  }
  document.body.removeChild(textarea);
}

let toastTimeout;
function showToast(message) {
  const toast = document.getElementById('toast-banner');
  const toastText = document.getElementById('toast-text');
  if (!toast) return;
  if (toastText) toastText.textContent = message;
  toast.classList.add('is-visible');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 3200);
}

// =========================================================================
// 4. MODAL DE ESTADO (showActionModal)
// =========================================================================
let actionModalOpener = null;

function formatHttpStatusLabel(httpStatus) {
  if (httpStatus === 0) return 'Sin conexión (HTTP 0)';
  if (typeof httpStatus === 'number') return `HTTP ${httpStatus}`;
  return 'Modo local';
}

function closeActionModal() {
  const modal = document.getElementById('action-status-modal');
  if (!modal) return;
  const opener = actionModalOpener;
  actionModalOpener = null;
  closeDialog(modal, () => opener?.focus?.());
}

function buildActionModal() {
  const modal = document.createElement('div');
  modal.id = 'action-status-modal';
  modal.className = 'os-dialog hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'action-status-title');

  const windowBox = document.createElement('div');
  windowBox.className = 'os-dialog__window';

  const head = document.createElement('div');
  head.className = 'os-dialog__head os-window__bar';

  const titles = document.createElement('div');
  titles.className = 'os-dialog__titles';

  const heading = document.createElement('h2');
  heading.className = 'os-dialog__title';
  heading.id = 'action-status-title';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'os-dialog__close';
  closeBtn.setAttribute('data-action-close', '');
  closeBtn.setAttribute('aria-label', 'Cerrar aviso');

  const closeGlyph = document.createElement('span');
  closeGlyph.className = 'os-window__ctrl';
  closeGlyph.setAttribute('aria-hidden', 'true');
  closeGlyph.textContent = '×';

  const body = document.createElement('div');
  body.className = 'os-dialog__body';

  const message = document.createElement('p');
  message.id = 'action-status-message';

  const badgeRow = document.createElement('p');
  const badge = document.createElement('span');
  badge.className = 'os-badge';
  badge.id = 'action-status-badge';

  const actions = document.createElement('div');
  actions.className = 'os-actions';

  const okBtn = document.createElement('button');
  okBtn.type = 'button';
  okBtn.className = 'os-btn os-btn--primary';
  okBtn.setAttribute('data-action-close', '');
  okBtn.textContent = 'Entendido';

  titles.appendChild(heading);
  head.appendChild(titles);
  closeBtn.appendChild(closeGlyph);
  head.appendChild(closeBtn);
  badgeRow.appendChild(badge);
  actions.appendChild(okBtn);
  body.appendChild(message);
  body.appendChild(badgeRow);
  body.appendChild(actions);
  windowBox.appendChild(head);
  windowBox.appendChild(body);
  modal.appendChild(windowBox);
  document.body.appendChild(modal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeActionModal();
  });
  modal.querySelectorAll?.('[data-action-close]').forEach((btn) => {
    btn.addEventListener('click', closeActionModal);
  });

  return modal;
}

function showActionModal({ title, message, httpStatus, ok }) {
  const modal = document.getElementById('action-status-modal') || buildActionModal();

  const badge = document.getElementById('action-status-badge');
  badge.textContent = formatHttpStatusLabel(httpStatus);
  badge.className = 'os-badge';

  document.getElementById('action-status-title').textContent = title;
  document.getElementById('action-status-message').textContent = message;

  actionModalOpener = document.activeElement ?? null;
  openDialog(modal);

  const focusTarget = modal.querySelector?.('[data-action-close]');
  focusTarget?.focus?.();
}

// =========================================================================
// 5. ARRANQUE (al final: las constantes ya están inicializadas)
// =========================================================================
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
