// ============================================================
// CLIENTE SUPABASE — PUNTO SILICIO LA CRUZ
// ============================================================
// El SDK se carga bajo demanda (una sola vez) la primera vez que
// se envía una solicitud, para no pesar en la ruta crítica.
// 1. Obtén tu "anon public" key en:
//    Supabase Dashboard -> Project Settings -> API -> Project API keys
// 2. Reemplaza 'TU_SUPABASE_ANON_KEY' con esa clave.

const SUPABASE_URL = 'https://kmzahtekrbaysrmzysdp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ElFDXpNOB8RmfQyU_D-DCA_f82Uilv0';
const SUPABASE_SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

let sdkPromise = null;

/** Inyecta el SDK de Supabase una sola vez; resuelve null si no se puede cargar. */
function loadSupabaseSdk() {
  if (window.supabase) return Promise.resolve(window.supabase);
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return Promise.resolve(null);
  }
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve) => {
      const parent = document.head || document.documentElement || document.body;
      if (!parent || typeof parent.appendChild !== 'function') {
        resolve(null);
        return;
      }
      const script = document.createElement('script');
      script.src = SUPABASE_SDK_URL;
      script.defer = true;
      script.onload = () => resolve(window.supabase ?? null);
      script.onerror = () => resolve(null);
      parent.appendChild(script);
    });
  }
  return sdkPromise;
}

function createSupabaseClient() {
  if (!window.supabase || SUPABASE_ANON_KEY === 'TU_SUPABASE_ANON_KEY') return null;
  try {
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (error) {
    console.error('No se pudo inicializar el cliente de Supabase:', error);
    return null;
  }
}

window.supabaseClient = createSupabaseClient();

function getSupabaseClient() {
  if (window.supabaseClient) return Promise.resolve(window.supabaseClient);
  return loadSupabaseSdk()
    .then(() => {
      if (!window.supabaseClient) window.supabaseClient = createSupabaseClient();
      return window.supabaseClient;
    })
    .catch(() => null);
}

/**
 * Envía una solicitud de contacto a la tabla `solicitudes_contacto`.
 * @param {{ origen: 'index'|'web'|'taller', nombre: string, contacto: string, servicio?: string, tipo_equipo?: string|null, mensaje: string }} payload
 */
window.submitSolicitudContacto = async function (payload) {
  const client = await getSupabaseClient();
  if (!client) {
    console.warn('Supabase no disponible: el SDK no cargó o falta la anon key.');
    return { ok: false, status: null, skipped: true };
  }

  try {
    const { error, status } = await client.from('solicitudes_contacto').insert([payload]);

    if (error) {
      console.error('Error al guardar solicitud en Supabase:', error);
      return { ok: false, status: status ?? error?.status ?? 500, error };
    }

    return { ok: true, status: status ?? 201 };
  } catch (error) {
    console.error('Error de red al guardar solicitud en Supabase:', error);
    return { ok: false, status: 0, error };
  }
};

/**
 * Consulta el estado de una orden de taller vía RPC `consultar_orden`.
 * @param {string} codigo
 */
window.consultarOrdenTaller = async function (codigo) {
  const client = await getSupabaseClient();
  if (!client) {
    return { ok: false, status: null, skipped: true };
  }

  try {
    const { data, error, status } = await client.rpc('consultar_orden', { codigo });

    if (error) {
      console.error('Error al consultar orden:', error);
      return { ok: false, status: status ?? error?.status ?? 500, error };
    }

    return { ok: true, status: status ?? 200, data: data && data[0] ? data[0] : null };
  } catch (error) {
    console.error('Error de red al consultar orden:', error);
    return { ok: false, status: 0, error };
  }
};
