-- Migración inicial para Punto Silicio
-- Incluye: Bucket media-web, tablas principales, restricciones, RPC consultar_orden y RLS

-- 1. Bucket público para imágenes de la empresa y servicios
insert into storage.buckets (id, name, public)
values ('media-web', 'media-web', true)
on conflict (id) do nothing;

-- Política de lectura pública para media-web
drop policy if exists "Lectura pública media-web" on storage.objects;
create policy "Lectura pública media-web"
on storage.objects for select
using (bucket_id = 'media-web');

-- 2. Tabla: servicios
create table if not exists public.servicios (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in ('taller', 'web', 'otro')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  descripcion text not null check (char_length(descripcion) <= 1000),
  precio_base numeric(10, 2),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.servicios enable row level security;

drop policy if exists "Lectura pública de servicios activos" on public.servicios;
create policy "Lectura pública de servicios activos"
on public.servicios for select
using (activo = true);

-- 3. Tabla: ordenes_taller
create table if not exists public.ordenes_taller (
  id uuid primary key default gen_random_uuid(),
  codigo_seguimiento text not null unique,
  cliente_nombre text not null check (char_length(cliente_nombre) between 2 and 120),
  cliente_telefono text,
  cliente_email text,
  equipo text not null check (char_length(equipo) between 2 and 150),
  problema_reportado text not null check (char_length(problema_reportado) <= 1000),
  estado text not null default 'recibido' check (estado in ('recibido', 'diagnostico', 'reparacion', 'listo', 'entregado')),
  notas_tecnico text,
  costo_estimado numeric(10, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ordenes_taller enable row level security;
-- Sin SELECT público directo; el cliente consulta únicamente vía RPC consultar_orden()

-- Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_ordenes_taller_updated_at on public.ordenes_taller;
create trigger trg_ordenes_taller_updated_at
before update on public.ordenes_taller
for each row execute function public.set_updated_at();

-- Función RPC pública y segura para seguimiento de clientes
create or replace function public.consultar_orden(codigo text)
returns table (
  codigo_seguimiento text,
  equipo text,
  estado text,
  notas_tecnico text,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    o.codigo_seguimiento,
    o.equipo,
    o.estado,
    o.notas_tecnico,
    o.updated_at
  from public.ordenes_taller o
  where upper(trim(o.codigo_seguimiento)) = upper(trim(codigo))
  limit 1;
$$;

-- 4. Tabla: solicitudes_contacto
create table if not exists public.solicitudes_contacto (
  id uuid primary key default gen_random_uuid(),
  origen text not null check (origen in ('index', 'web', 'taller')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  contacto text not null check (char_length(contacto) between 5 and 150),
  mensaje text not null check (char_length(mensaje) between 5 and 2000),
  estado text not null default 'nuevo' check (estado in ('nuevo', 'en_proceso', 'cerrado')),
  created_at timestamptz not null default now()
);

alter table public.solicitudes_contacto enable row level security;

drop policy if exists "Inserción pública de solicitudes" on public.solicitudes_contacto;
create policy "Inserción pública de solicitudes"
on public.solicitudes_contacto for insert
with check (true);

grant insert on table public.solicitudes_contacto to anon;

-- 5. Tabla: notificaciones_log (observabilidad e idempotencia)
create table if not exists public.notificaciones_log (
  id uuid primary key default gen_random_uuid(),
  evento_id text not null unique,
  canal text not null check (canal in ('email', 'whatsapp')),
  destinatario text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviado', 'fallido')),
  intentos int not null default 1,
  error_detalle text,
  created_at timestamptz not null default now()
);

alter table public.notificaciones_log enable row level security;
-- Sin acceso público; solo lectura/escritura vía SERVICE_ROLE_KEY desde Edge Functions
