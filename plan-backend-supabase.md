# Plan de Arquitectura Back-end en la Nube con Supabase (Punto Silicio)

## 1. Contexto y Requisitos
- **Dominio**: Sitio web público de **Punto Silicio** (`index.html`, `taller.html`, `web.html`) para mostrar la empresa, sus servicios y dar seguimiento a clientes.
- **Objetivos funcionales**:
  1. Mostrar el catálogo de servicios de la empresa (`servicios`).
  2. Recibir solicitudes de contacto/cotización desde la web (`solicitudes_contacto`).
  3. Permitir a los clientes consultar el estado de su equipo en taller mediante un código de seguimiento (`ordenes_taller`).
  4. Enviar notificaciones automáticas por **Email** y **WhatsApp** cuando entra una solicitud o cambia el estado de una orden en taller.
  5. Gestionar los datos directamente desde el **Dashboard de Supabase (Table Editor)**, sin necesidad de construir un panel `admin.html` propio.
- **Requisitos no funcionales**:
  - Cero servidores propios que mantener (Serverless con Supabase Cloud).
  - Seguridad estricta (RLS) para que ningún dato personal de clientes quede expuesto públicamente.
  - Resiliencia en notificaciones (reintentos, idempotencia y registro de fallos).

---

## 2. Arquitectura del Sistema

```mermaid
flowchart LR
    WEB[Web Pública: index / taller / web] -->|HTTPS + Anon Key| API[Supabase PostgREST / RPC]
    API --> DB[(PostgreSQL + RLS)]
    API --> ST[Supabase Storage]

    DB -->|Database Webhook| EF[Edge Function: dispatch-notifications]
    EF -->|Email API| RESEND[Resend / Brevo]
    EF -->|WhatsApp Cloud API / Twilio| WA[WhatsApp]
    EF -->|Log & Retry State| NLOG[(notificaciones_log)]
```

### Límites de Servicio (Service Boundaries)
1. **Core Data (Supabase PostgreSQL + RLS)**: Fuente de verdad, control de acceso por filas y función RPC `consultar_orden` para seguimiento público seguro.
2. **Notification Service (Edge Functions)**: Procesamiento asíncrono de eventos de base de datos, desacoplado de la respuesta al usuario web para no bloquear formularios.
3. **Media Service (Supabase Storage)**: Almacenamiento de imágenes públicas de la empresa y servicios (`media-web`).

---

## 3. Modelo de Datos y Contratos (PostgreSQL)

### Tablas Principales
1. **`servicios`**: `id (uuid PK)`, `categoria ('taller'|'web'|'otro')`, `nombre`, `descripcion`, `precio_base`, `activo (bool)`, `created_at`.
2. **`ordenes_taller`**: `id (uuid PK)`, `codigo_seguimiento (text unique, ej. PS-2026-001)`, `cliente_nombre`, `cliente_telefono`, `cliente_email`, `equipo`, `problema_reportado`, `estado ('recibido'|'diagnostico'|'reparacion'|'listo'|'entregado')`, `notas_tecnico`, `costo_estimado`, `created_at`, `updated_at`.
3. **`solicitudes_contacto`**: `id (uuid PK)`, `origen ('index'|'web'|'taller')`, `nombre`, `contacto`, `mensaje`, `estado ('nuevo'|'en_proceso'|'cerrado')`, `created_at`.
4. **`notificaciones_log`** *(Observabilidad e Idempotencia)*:
   - `id (uuid PK)`, `evento_id (text unique)` (clave de idempotencia), `canal ('email'|'whatsapp')`, `destinatario`, `estado ('pendiente'|'enviado'|'fallido')`, `intentos (int)`, `error_detalle (text)`, `created_at`.

### Contratos de API / RPC (Acceso Público)
- `GET /rest/v1/servicios?activo=eq.true`: Lista servicios activos para mostrar en la web.
- `POST /rest/v1/solicitudes_contacto`: Inserta solicitud desde los formularios (con `CHECK` constraints de longitud y formato).
- `POST /rest/v1/rpc/consultar_orden`: Recibe `{ "codigo": "PS-2026-001" }` y retorna únicamente `{ codigo_seguimiento, equipo, estado, notas_tecnico, updated_at }` (sin exponer teléfono ni email).

---

## 4. Seguridad (RLS y Anti-Abuso)
- **RLS habilitado en todas las tablas** (el dueño administra todo desde el Dashboard de Supabase con permisos de servicio):
  - `servicios`: `SELECT` público únicamente si `activo = true`.
  - `solicitudes_contacto`: `INSERT` público; sin `SELECT/UPDATE/DELETE` público.
  - `ordenes_taller`: Sin `SELECT` público directo (solo vía RPC `consultar_orden` con `SECURITY DEFINER`).
  - `notificaciones_log`: Sin acceso público; escritura únicamente desde Edge Function con `SERVICE_ROLE_KEY`.
- **Protección contra spam**: Activar Cloudflare Turnstile / hCaptcha en formularios públicos si se detecta abuso.

---

## 5. Pipeline de Notificaciones (WhatsApp + Email)

### Flujo Event-Driven
1. **Disparadores (Database Webhooks)**:
   - `INSERT` en `solicitudes_contacto` -> Notifica a Punto Silicio por **Email** y **WhatsApp** con los datos del cliente.
   - `UPDATE` en `ordenes_taller` (cuando cambia `estado` desde el Dashboard de Supabase) -> Notifica al cliente por **WhatsApp** (y/o **Email** si lo proporcionó) con su código de seguimiento y nuevo estado.
2. **Edge Function `dispatch-notifications` (Deno/TypeScript)**:
   - Verifica firma del webhook.
   - Genera `evento_id` único (ej. `orden_<id>_<estado>`) y consulta `notificaciones_log` para garantizar **idempotencia** (no enviar duplicados).
   - **Email**: Llamada HTTP a **Resend** (o Brevo) usando `RESEND_API_KEY` en Supabase Secrets.
   - **WhatsApp**: Llamada HTTP a **WhatsApp Cloud API (Meta)** o **Twilio** usando plantillas aprobadas.
   - **Resiliencia**: Timeout de 5s por proveedor; si falla un canal, no bloquea el otro. Registra el resultado en `notificaciones_log`.

---

## 6. Plan de Implementación por Fases
1. **Fase 1 (Infraestructura)**: Crear proyecto en Supabase Cloud, configurar Secrets (`RESEND_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`) y bucket público `media-web`.
2. **Fase 2 (Base de Datos)**: Ejecutar migración SQL con tablas, `CHECK` constraints, función RPC `consultar_orden` y políticas RLS.
3. **Fase 3 (Edge Function)**: Desplegar `dispatch-notifications` y conectar los Database Webhooks.
4. **Fase 4 (Frontend Público)**: Crear `js/supabase-client.js` y conectar formularios + buscador de órdenes en `index.html`, `taller.html` y `web.html`.

---

## 7. Verificación y Observabilidad
- **Pruebas de seguridad**: Intentar leer `solicitudes_contacto` y `ordenes_taller` sin autenticación desde la consola del navegador (debe devolver `[]` o `401/403`).
- **Pruebas de notificaciones**: Insertar una solicitud de prueba y cambiar el estado de una orden en el Table Editor de Supabase; verificar llegada de Email + WhatsApp y registro `enviado` en `notificaciones_log`.
- **Monitoreo**: Revisar logs de Edge Functions en el dashboard de Supabase y consultar `notificaciones_log` donde `estado = 'fallido'`.
