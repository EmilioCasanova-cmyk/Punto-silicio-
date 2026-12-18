import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const WHATSAPP_TOKEN = Deno.env.get("WHATSAPP_TOKEN") ?? "";
const WHATSAPP_PHONE_ID = Deno.env.get("WHATSAPP_PHONE_ID") ?? "";
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "contacto@puntosilicio.com";
const ADMIN_WHATSAPP = Deno.env.get("ADMIN_WHATSAPP") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 5000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function sendEmail(to: string, subject: string, html: string) {
  if (!RESEND_API_KEY || !to) return { ok: false, error: "Falta RESEND_API_KEY o destinatario" };
  const res = await fetchWithTimeout("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Punto Silicio <notificaciones@puntosilicio.com>",
      to: [to],
      subject,
      html,
    }),
  });
  if (!res.ok) return { ok: false, error: await res.text() };
  return { ok: true };
}

async function sendWhatsApp(to: string, text: string) {
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID || !to) {
    return { ok: false, error: "Falta configuración de WhatsApp o destinatario" };
  }
  const cleanPhone = to.replace(/\D/g, "");
  const res = await fetchWithTimeout(
    `https://graph.facebook.com/v19.0/${WHATSAPP_PHONE_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanPhone,
        type: "text",
        text: { body: text },
      }),
    },
  );
  if (!res.ok) return { ok: false, error: await res.text() };
  return { ok: true };
}

async function logAndSend(
  eventoId: string,
  canal: "email" | "whatsapp",
  destinatario: string,
  sender: () => Promise<{ ok: boolean; error?: string }>,
) {
  const { data: existing } = await supabase
    .from("notificaciones_log")
    .select("id, estado, intentos")
    .eq("evento_id", eventoId)
    .maybeSingle();

  if (existing?.estado === "enviado") return; // Idempotencia: ya enviado

  const result = await sender();
  const logPayload = {
    estado: result.ok ? "enviado" : "fallido",
    error_detalle: result.error ?? null,
    intentos: (existing?.intentos ?? 0) + 1,
  };

  if (existing) {
    await supabase.from("notificaciones_log").update(logPayload).eq("id", existing.id);
    return;
  }

  await supabase.from("notificaciones_log").insert({
    evento_id: eventoId,
    canal,
    destinatario,
    ...logPayload,
  });
}

Deno.serve(async (req) => {
  const authHeader = req.headers.get("authorization") ?? "";
  const webhookHeader = req.headers.get("x-webhook-secret") ?? "";
  if (
    !WEBHOOK_SECRET ||
    (authHeader !== `Bearer ${WEBHOOK_SECRET}` && webhookHeader !== WEBHOOK_SECRET)
  ) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const payload = await req.json();
    const { type, table, record, old_record } = payload;

    if (table === "solicitudes_contacto" && type === "INSERT") {
      const baseId = `solicitud_${record.id}`;
      const extras = [
        record.servicio ? `Servicio: ${record.servicio}` : null,
        record.tipo_equipo ? `Equipo: ${record.tipo_equipo}` : null,
      ].filter(Boolean).join(" | ");
      const msg = `Nueva solicitud (${record.origen}): ${record.nombre} - ${record.contacto}${extras ? `\n${extras}` : ""}\n${record.mensaje}`;

      await Promise.all([
        logAndSend(`${baseId}_email`, "email", ADMIN_EMAIL, () =>
          sendEmail(
            ADMIN_EMAIL,
            "Nueva solicitud en Punto Silicio",
            `<p>${escapeHtml(msg).replace(/\n/g, "<br>")}</p>`,
          ),
        ),
        ADMIN_WHATSAPP
          ? logAndSend(`${baseId}_wa`, "whatsapp", ADMIN_WHATSAPP, () => sendWhatsApp(ADMIN_WHATSAPP, msg))
          : Promise.resolve(),
      ]);
    }

    if (
      table === "ordenes_taller" &&
      type === "UPDATE" &&
      record?.estado &&
      record.estado !== old_record?.estado
    ) {
      const baseId = `orden_${record.id}_${record.estado}`;
      const msg = `Hola ${record.cliente_nombre}, tu equipo (${record.equipo}) con código ${record.codigo_seguimiento} cambió a estado: ${record.estado.toUpperCase()}.`;

      await Promise.all([
        record.cliente_email
          ? logAndSend(`${baseId}_email`, "email", record.cliente_email, () =>
              sendEmail(
                record.cliente_email,
                `Actualización de orden ${record.codigo_seguimiento}`,
                `<p>${escapeHtml(msg)}</p>`,
              ),
            )
          : Promise.resolve(),
        record.cliente_telefono
          ? logAndSend(`${baseId}_wa`, "whatsapp", record.cliente_telefono, () =>
              sendWhatsApp(record.cliente_telefono, msg),
            )
          : Promise.resolve(),
      ]);
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
