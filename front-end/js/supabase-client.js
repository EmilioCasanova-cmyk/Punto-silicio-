// ============================================================
// CLIENTE SUPABASE — PUNTO SILICIO LA CRUZ
// ============================================================
// 1. Obtén tu "anon public" key en:
//    Supabase Dashboard -> Project Settings -> API -> Project API keys
// 2. Reemplaza 'TU_SUPABASE_ANON_KEY' con esa clave.

const SUPABASE_URL = 'https://kmzahtekrbaysrmzysdp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ElFDXpNOB8RmfQyU_D-DCA_f82Uilv0';

window.supabaseClient =
  window.supabase && SUPABASE_ANON_KEY !== 'TU_SUPABASE_ANON_KEY'
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

/**
 * Envía una solicitud de contacto a la tabla `solicitudes_contacto`.
 * @param {{ origen: 'index'|'web'|'taller', nombre: string, contacto: string, servicio?: string, tipo_equipo?: string|null, mensaje: string }} payload
 */
window.submitSolicitudContacto = async function (payload) {
  if (!window.supabaseClient) {
    console.warn('Supabase no configurado: falta SUPABASE_ANON_KEY en js/supabase-client.js');
    return { ok: false, status: null, skipped: true };
  }

  try {
    const { error, status } = await window.supabaseClient
      .from('solicitudes_contacto')
      .insert([payload]);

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
  if (!window.supabaseClient) {
    return { ok: false, status: null, skipped: true };
  }

  try {
    const { data, error, status } = await window.supabaseClient.rpc('consultar_orden', {
      codigo,
    });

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
