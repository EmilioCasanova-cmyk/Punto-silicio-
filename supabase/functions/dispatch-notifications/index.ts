import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml, sendEmail, sendWhatsApp } from "../_shared/notify.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "contacto@puntosilicio.com";
const ADMIN_WHATSAPP = Deno.env.get("ADMIN_WHATSAPP") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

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
