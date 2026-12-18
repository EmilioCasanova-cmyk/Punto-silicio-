/* ============================================================
   PUNTO SILICIO LA CRUZ — LÓGICA PRINCIPAL
   Requiere: GSAP, ScrollTrigger, tsParticles, Vanilla-Tilt, Lucide
   ============================================================ */

// Inicializar iconos Lucide
lucide.createIcons();

// =========================================================================
// 1. PARTICLES / NODOS DE SILICIO INTERACTIVOS EN FONDO BLUEPRINT
// =========================================================================
window.addEventListener('load', async () => {
  try {
    if (window.tsParticles) {
      await tsParticles.load("tsparticles", {
        fpsLimit: 60,
        particles: {
          number: { value: 38, density: { enable: true, area: 900 } },
          color: { value: ["#FFD200", "#29A383", "#FFFFFF"] },
          shape: { type: ["circle", "square"] },
          opacity: { value: 0.35 },
          size: { value: { min: 2, max: 4 } },
          links: {
            enable: true,
            distance: 145,
            color: "#93C5FD",
            opacity: 0.22,
            width: 1.2
          },
          move: {
            enable: true,
            speed: 0.9,
            direction: "none",
            outModes: { default: "bounce" }
          }
        },
        interactivity: {
          events: {
            onHover: { enable: true, mode: "grab" },
            resize: true
          },
          modes: {
            grab: { distance: 160, links: { opacity: 0.55 } }
          }
        },
        detectRetina: true
      });
    }
  } catch (err) {
    console.warn("tsParticles fallback:", err);
  }

  // =======================================================================
  // 2. ANIMACIONES GSAP + SCROLLTRIGGER
  // =======================================================================
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    gsap.from(".hero-animate", {
      y: 28,
      opacity: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: "power3.out"
    });

    gsap.utils.toArray(".reveal-section").forEach((sec) => {
      gsap.from(sec, {
        y: 30,
        opacity: 0,
        duration: 0.7,
        ease: "power2.out",
        scrollTrigger: {
          trigger: sec,
          start: "top 86%",
          once: true
        }
      });
    });

    gsap.utils.toArray(".reveal-card").forEach((card, idx) => {
      gsap.from(card, {
        y: 26,
        opacity: 0,
        duration: 0.65,
        delay: (idx % 2) * 0.12,
        ease: "power2.out",
        scrollTrigger: {
          trigger: card,
          start: "top 88%",
          once: true
        }
      });
    });
  }

  // Inicializar estado por defecto del Simulador y Laboratorio Web
  updateDiagnosticOutput();
  setWebLabState('after');
});

// =========================================================================
// 3. SELECTOR INTERACTIVO DE DIVISIÓN (TALLER VS. ESTUDIO WEB VS. COMPLETA)
// =========================================================================
function setActiveDivision(mode, scrollTarget = null) {
  const tallerSec = document.getElementById('division-taller');
  const webSec = document.getElementById('division-web');
  const tabs = document.querySelectorAll('.div-tab');

  tabs.forEach((btn) => {
    if (btn.dataset.mode === mode) {
      btn.classList.remove('bg-white');
      btn.classList.add('bg-accent-yellow');
    } else {
      btn.classList.remove('bg-accent-yellow');
      btn.classList.add('bg-white');
    }
  });

  if (tallerSec && webSec) {
    if (mode === 'all') {
      tallerSec.classList.remove('hidden');
      webSec.classList.remove('hidden');
    } else if (mode === 'taller') {
      tallerSec.classList.remove('hidden');
      webSec.classList.add('hidden');
    } else if (mode === 'web') {
      tallerSec.classList.add('hidden');
      webSec.classList.remove('hidden');
    }
  }

  if (window.ScrollTrigger) {
    ScrollTrigger.refresh();
  }

  if (scrollTarget) {
    const el = document.querySelector(scrollTarget);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

// =========================================================================
// 4. SIMULADOR INTERACTIVO DE DIAGNÓSTICO RÁPIDO
// =========================================================================
let simState = {
  device: 'Laptop',
  symptom: 'calienta'
};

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
    if (btn.dataset.device === device) {
      btn.classList.remove('bg-white');
      btn.classList.add('bg-accent-yellow');
    } else {
      btn.classList.remove('bg-accent-yellow');
      btn.classList.add('bg-white');
    }
  });
  updateDiagnosticOutput();
}

function selectSimSymptom(symptom) {
  simState.symptom = symptom;
  document.querySelectorAll('.sim-symptom-btn').forEach((btn) => {
    if (btn.dataset.symptom === symptom) {
      btn.classList.remove('bg-white', 'text-blueprint-ink');
      btn.classList.add('bg-accent-mint', 'text-white');
    } else {
      btn.classList.remove('bg-accent-mint', 'text-white');
      btn.classList.add('bg-white', 'text-blueprint-ink');
    }
  });
  updateDiagnosticOutput();
}

function updateDiagnosticOutput() {
  const planTitle = document.getElementById('sim-plan-title');
  if (!planTitle) return;
  const data = diagnosticRules[simState.symptom][simState.device];
  planTitle.textContent = data.title;
  document.getElementById('sim-plan-price').textContent = data.price;
  document.getElementById('sim-time-badge').textContent = data.time;
  document.getElementById('sim-plan-desc').textContent = data.desc;
  document.getElementById('sim-ready-message').textContent = `"${data.msg}"`;
}

function copyDiagnosticMessage() {
  const text = document.getElementById('sim-ready-message').textContent.replace(/^"|"$/g, '');
  copyTextToClipboard(text, 'Diagnóstico copiado. ¡Pégalo en nuestro Instagram!');
}

function sendDiagnosticToModal() {
  const data = diagnosticRules[simState.symptom][simState.device];
  openContactModal(data.title, data.msg);
}

// =========================================================================
// 5. LABORATORIO INTERACTIVO "ANTES VS. DESPUÉS" HTML / CSS / JS
// =========================================================================
function setWebLabState(state) {
  const btnBefore = document.getElementById('btn-lab-before');
  const btnAfter = document.getElementById('btn-lab-after');
  if (!btnBefore || !btnAfter) return;
  const urlBar = document.getElementById('lab-url-bar');
  const statusPill = document.getElementById('lab-status-pill');
  const browserCanvas = document.getElementById('lab-browser-canvas');
  const diagHeading = document.getElementById('lab-diag-heading');
  const scoreBadge = document.getElementById('lab-lighthouse-score');
  const codeDetails = document.getElementById('lab-code-details');

  if (state === 'before') {
    btnBefore.classList.add('bg-red-500', 'text-white');
    btnBefore.classList.remove('text-blue-200');
    btnAfter.classList.remove('bg-accent-mint', 'text-white');
    btnAfter.classList.add('text-blue-200');

    urlBar.textContent = 'http://sitio-desactualizado.cr • 4 Errores JS';
    statusPill.textContent = 'CON FALLOS';
    statusPill.className = 'font-fredoka text-xs bg-red-500 text-white px-2.5 py-0.5 rounded-full';

    browserCanvas.className = 'p-5 flex-1 flex flex-col justify-between bg-slate-200 text-slate-700 overflow-hidden';
    browserCanvas.innerHTML = `
      <div class="border-2 border-dashed border-red-400 p-3 bg-red-50 rounded-lg">
        <div class="flex justify-between items-center text-xs text-red-700 code-font mb-2">
          <span>[Uncaught TypeError: Cannot read 'addEventListener']</span>
          <span>overflow-x!</span>
        </div>
        <div class="w-[118%] bg-slate-400 text-white p-2 text-xs font-serif">
          Menú desbordado fuera de pantalla en móvil • Texto sin contraste
        </div>
      </div>
      <div class="my-4 grid grid-cols-2 gap-2">
        <div class="bg-slate-300 h-20 p-2 text-xs border border-slate-400">Imagen rota (404)</div>
        <div class="bg-slate-300 h-20 p-2 text-xs border border-slate-400">Botón contacto sin acción</div>
      </div>
      <div class="bg-red-100 border border-red-400 text-red-800 text-xs p-2.5 rounded">
        Resultado: El visitante abandona la página en menos de 5 segundos.
      </div>
    `;

    diagHeading.textContent = 'PROBLEMAS DETECTADOS EN AUDITORÍA';
    scoreBadge.className = 'w-14 h-14 rounded-full bg-red-500 text-white border-3 border-blueprint-ink flex flex-col items-center justify-center font-oswald leading-none';
    scoreBadge.innerHTML = '<span class="text-lg">42</span><span class="text-[10px]">SCORE</span>';

    codeDetails.innerHTML = `
      <div class="bg-white border-2 border-red-400 rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-red-600 block">HTML • Estructura Obsoleta</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Falta etiqueta viewport móvil, etiquetas sin jerarquía y enlaces rotos.</p>
      </div>
      <div class="bg-white border-2 border-red-400 rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-red-600 block">CSS • Maquetación Quebrada</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Anchos fijos en píxeles que provocan scroll horizontal y superposición de textos.</p>
      </div>
      <div class="bg-white border-2 border-red-400 rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-red-600 block">JavaScript • Scripts Bloqueados</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Errores en consola que impiden enviar formularios o abrir el menú móvil.</p>
      </div>
    `;
  } else {
    btnAfter.classList.add('bg-accent-mint', 'text-white');
    btnAfter.classList.remove('text-blue-200');
    btnBefore.classList.remove('bg-red-500', 'text-white');
    btnBefore.classList.add('text-blue-200');

    urlBar.textContent = 'https://negocio-local.cr • Lighthouse: 99/100';
    statusPill.textContent = 'OPTIMIZADA';
    statusPill.className = 'font-fredoka text-xs bg-accent-mint text-white px-2.5 py-0.5 rounded-full';

    browserCanvas.className = 'p-5 flex-1 flex flex-col justify-between bg-white text-blueprint-ink';
    browserCanvas.innerHTML = `
      <div class="flex items-center justify-between border-b-2 border-slate-200 pb-2.5">
        <span class="font-oswald text-base uppercase text-blueprint">NEGOCIO LOCAL CR</span>
        <span class="bg-accent-yellow text-blueprint-ink font-fredoka text-xs px-2.5 py-1 rounded-lg border border-blueprint-ink">Menú Fluido ✓</span>
      </div>
      <div class="my-4 bg-blueprint text-white p-4 rounded-xl border-2 border-blueprint-ink">
        <span class="text-xs font-fredoka text-accent-yellow uppercase">100% Responsiva</span>
        <h5 class="font-oswald text-xl uppercase mt-0.5">Diseño Limpio y Rápido en Cualquier Pantalla</h5>
        <p class="font-roboto text-xs text-blue-100 mt-1">Sin desbordamientos, con tipografía legible y botones táctiles.</p>
      </div>
      <div class="bg-accent-mint/15 border border-accent-mint text-accent-mintDark font-fredoka text-xs p-2.5 rounded-xl flex items-center justify-between">
        <span>✓ 0 Errores en consola JS</span>
        <span>Carga &lt; 0.8s</span>
      </div>
    `;

    diagHeading.textContent = 'INTERVENCIÓN APLICADA EN EL CÓDIGO';
    scoreBadge.className = 'w-14 h-14 rounded-full bg-accent-mint text-white border-3 border-blueprint-ink flex flex-col items-center justify-center font-oswald leading-none';
    scoreBadge.innerHTML = '<span class="text-lg">99</span><span class="text-[10px]">SCORE</span>';

    codeDetails.innerHTML = `
      <div class="bg-white border-2 border-accent-mint rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-accent-mintDark block">HTML5 • Semántica y SEO Técnico</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Meta viewport configurado, estructura accesible y etiquetas optimizadas para buscadores.</p>
      </div>
      <div class="bg-white border-2 border-accent-mint rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-accent-mintDark block">CSS3 • Grid & Flexbox Adaptable</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Eliminación de scroll horizontal y diseño fluido para celulares, tablets y monitores.</p>
      </div>
      <div class="bg-white border-2 border-accent-mint rounded-xl p-3">
        <span class="font-oswald text-sm uppercase text-accent-mintDark block">JavaScript • Código Limpio y Modular</span>
        <p class="font-roboto text-xs sm:text-sm text-slate-700">Manejo seguro de eventos, validación de formularios y animaciones fluidas sin errores.</p>
      </div>
    `;
  }
}

// =========================================================================
// 6. MODAL DE CONTACTO Y UTILIDADES DE PORTAPAPELES
// =========================================================================
function openContactModal(preselectedService = 'Consulta General', prefilledDetails = '') {
  const modal = document.getElementById('contact-modal');
  const select = document.getElementById('modal-service');
  const detailsInput = document.getElementById('modal-details');
  const outputBox = document.getElementById('modal-output-box');

  outputBox.classList.add('hidden');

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

  if (prefilledDetails) {
    detailsInput.value = prefilledDetails;
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeContactModal() {
  const modal = document.getElementById('contact-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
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
    showToast('Completa nombre (mín. 2), contacto (mín. 5) y detalle (mín. 5)');
    return;
  }

  const equipmentLine = equipment ? `\nEquipo: ${equipment}` : '';
  const summary = `Hola @punto.silicio.la.cruz 👋\nNombre: ${name}\nTeléfono: ${contact}\nServicio: ${service}${equipmentLine}\nDetalle: ${details}\nUbicación: La Cruz, Guanacaste`;

  document.getElementById('modal-summary-text').textContent = summary;
  document.getElementById('modal-output-box').classList.remove('hidden');

  if (window.submitSolicitudContacto) {
    isSubmittingContacto = true;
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
        showActionModal({
          title: 'Solicitud enviada',
          message: 'Tu solicitud fue enviada.',
          httpStatus: result.status ?? 201,
          ok: true,
        });
      } else if (result?.skipped) {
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
    }
  }
}

function copyModalSummary() {
  const summary = document.getElementById('modal-summary-text').textContent;
  copyTextToClipboard(summary, 'Resumen copiado. ¡Pégalo en nuestro Instagram!');
}

function copyInstagram() {
  copyTextToClipboard('@punto.silicio.la.cruz', 'Usuario @punto.silicio.la.cruz copiado');
}

function copyTextToClipboard(text, successMsg) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast(successMsg);
  } catch (err) {
    showToast('No se pudo copiar automáticamente');
  }
  document.body.removeChild(textarea);
}

let toastTimeout;
function showToast(message) {
  const toast = document.getElementById('toast-banner');
  const toastText = document.getElementById('toast-text');
  toastText.textContent = message;
  toast.classList.remove('translate-y-24', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('translate-y-24', 'opacity-0');
    toast.classList.remove('translate-y-0', 'opacity-100');
  }, 3200);
}

function formatHttpStatusLabel(httpStatus) {
  if (httpStatus === 0) return 'Sin conexión (HTTP 0)';
  if (typeof httpStatus === 'number') return `HTTP ${httpStatus}`;
  return 'Modo local';
}

function showActionModal({ title, message, httpStatus, ok }) {
  let modal = document.getElementById('action-status-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'action-status-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'action-status-title');
    modal.className = 'fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-6 bg-blueprint-ink/80 backdrop-blur-sm';

    const card = document.createElement('div');
    card.className = 'bp-card bg-accent-card text-blueprint-ink w-full max-w-md p-4 sm:p-6 lg:p-8 relative max-h-[90dvh] overflow-y-auto space-y-4';

    const badge = document.createElement('span');
    badge.id = 'action-status-badge';

    const heading = document.createElement('h3');
    heading.id = 'action-status-title';
    heading.className = 'font-oswald text-2xl sm:text-3xl uppercase text-blueprint-ink leading-tight';

    const body = document.createElement('p');
    body.id = 'action-status-message';
    body.className = 'font-roboto text-sm sm:text-base text-slate-700 leading-relaxed';

    const closeBtn = document.createElement('button');
    closeBtn.id = 'action-status-close';
    closeBtn.type = 'button';
    closeBtn.textContent = 'Entendido';
    closeBtn.className = 'bp-btn min-h-[48px] w-full bg-accent-yellow hover:bg-accent-yellowHover text-blueprint-ink font-oswald uppercase text-lg py-2.5 px-4 flex items-center justify-center cursor-pointer';

    const close = () => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    };
    closeBtn.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
    });

    card.appendChild(badge);
    card.appendChild(heading);
    card.appendChild(body);
    card.appendChild(closeBtn);
    modal.appendChild(card);
    document.body.appendChild(modal);
  }

  const badge = document.getElementById('action-status-badge');
  badge.textContent = formatHttpStatusLabel(httpStatus);
  badge.className = ok
    ? 'inline-block px-3 py-1 rounded-full text-xs font-fredoka uppercase bg-accent-mint/20 text-accent-mintDark border-2 border-accent-mint'
    : 'inline-block px-3 py-1 rounded-full text-xs font-fredoka uppercase bg-red-400 text-white border-2 border-blueprint-ink';

  document.getElementById('action-status-title').textContent = title;
  document.getElementById('action-status-message').textContent = message;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('action-status-close')?.focus?.();
}

// Cerrar modal al hacer clic fuera de la tarjeta
const contactModalEl = document.getElementById('contact-modal');
if (contactModalEl) {
  contactModalEl.addEventListener('click', (e) => {
    if (e.target.id === 'contact-modal') {
      closeContactModal();
    }
  });
}

// Cerrar menú móvil al tocar fuera del header o al elegir un enlace
document.addEventListener('click', (e) => {
  const menu = document.getElementById('mobile-menu');
  const btn = document.getElementById('mobile-menu-btn');
  if (!menu || menu.classList.contains('hidden')) return;

  const clickedLink = e.target.closest('#mobile-menu a');
  const clickedInsideHeader = e.target.closest('header');
  if (clickedLink || !clickedInsideHeader) {
    menu.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    document.getElementById('mobile-menu-icon-open')?.classList.remove('hidden');
    document.getElementById('mobile-menu-icon-close')?.classList.add('hidden');
  }
});
