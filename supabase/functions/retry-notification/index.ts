import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml, sendEmail, sendWhatsApp } from "../_shared/notify.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const ALLOWED_ORIGINS = new Set([
  "https://localhost",
  "capacitor://localhost",
  "http://localhost",
]);

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://localhost";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function buildNotificationContent(eventoId: string) {
  if (eventoId.startsWith("orden_")) {
    // Formato: orden_<uuid>_<estado>_<canal>
    const parts = eventoId.split("_");
    const ordenId = parts[1];
    const estado = parts[2] ?? "";
    const { data: orden } = await supabase
      .from("ordenes_taller")
      .select("cliente_nombre, equipo, codigo_seguimiento, estado")
      .eq("id", ordenId)
      .maybeSingle();

    if (!orden) return null;
    const estadoActual = estado || orden.estado;
    const text = `Hola ${orden.cliente_nombre}, tu equipo (${orden.equipo}) con código ${orden.codigo_seguimiento} cambió a estado: ${estadoActual.toUpperCase()}.`;
    return {
      subject: `Actualización de orden ${orden.codigo_seguimiento}`,
      text,
      html: `<p>${escapeHtml(text)}</p>`,
    };
  }

  if (eventoId.startsWith("solicitud_")) {
    const parts = eventoId.split("_");
    const solicitudId = parts[1];
    const { data: sol } = await supabase
      .from("solicitudes_contacto")
      .select("origen, nombre, contacto, servicio, tipo_equipo, mensaje")
      .eq("id", solicitudId)
      .maybeSingle();

    if (!sol) return null;
    const extras = [
      sol.servicio ? `Servicio: ${sol.servicio}` : null,
      sol.tipo_equipo ? `Equipo: ${sol.tipo_equipo}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    const text = `Nueva solicitud (${sol.origen}): ${sol.nombre} - ${sol.contacto}${extras ? `\n${extras}` : ""}\n${sol.mensaje}`;
    return {
      subject: "Nueva solicitud en Punto Silicio",
      text,
      html: `<p>${escapeHtml(text).replace(/\n/g, "<br>")}</p>`,
    };
  }

  return null;
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method Not Allowed" }), {
      status: 405,
      headers,
    });
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers,
    });
  }

  // Verificar usuario y nivel MFA aal2
  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  const claims = decodeJwtPayload(token);
  if (userErr || !userData?.user || claims?.aal !== "aal2") {
    return new Response(JSON.stringify({ ok: false, error: "MFA aal2 requerido" }), {
      status: 403,
      headers,
    });
  }

  const { data: adminRow } = await supabase
    .from("admin_users")
    .select("activo")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (!adminRow?.activo) {
    return new Response(JSON.stringify({ ok: false, error: "Admin inactivo o no autorizado" }), {
      status: 403,
      headers,
    });
  }

  try {
    const body = await req.json();
    const logId = typeof body?.log_id === "string" ? body.log_id.trim() : "";
    if (!logId) {
      return new Response(JSON.stringify({ ok: false, error: "log_id requerido" }), {
        status: 400,
        headers,
      });
    }

    const { data: logRow, error: logErr } = await supabase
      .from("notificaciones_log")
      .select("id, evento_id, canal, destinatario, estado, intentos")
      .eq("id", logId)
      .maybeSingle();

    if (logErr || !logRow) {
      return new Response(JSON.stringify({ ok: false, error: "Registro no encontrado" }), {
        status: 404,
        headers,
      });
    }

    if (logRow.estado === "enviado") {
      return new Response(JSON.stringify({ ok: true, alreadySent: true }), { headers });
    }

    const content = await buildNotificationContent(logRow.evento_id);
    if (!content) {
      return new Response(JSON.stringify({ ok: false, error: "Origen del evento no encontrado" }), {
        status: 404,
        headers,
      });
    }

    const sendRes =
      logRow.canal === "email"
        ? await sendEmail(logRow.destinatario, content.subject, content.html)
        : await sendWhatsApp(logRow.destinatario, content.text);

    await supabase
      .from("notificaciones_log")
      .update({
        estado: sendRes.ok ? "enviado" : "fallido",
        error_detalle: sendRes.error ?? null,
        intentos: (logRow.intentos ?? 0) + 1,
      })
      .eq("id", logRow.id);

    return new Response(JSON.stringify({ ok: sendRes.ok, error: sendRes.error ?? null }), {
      status: sendRes.ok ? 200 : 502,
      headers,
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers,
    });
  }
});
