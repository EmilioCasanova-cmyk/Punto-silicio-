-- Migración: Seguridad Admin (MFA aal2 + admin_users + auditoría),
-- generación automática de codigo_seguimiento, notas_admin, evidencias-taller e índices móviles.

-- 1. Tabla de administradores autorizados (permite revocación instantánea)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "Admin lee su propio registro" on public.admin_users;
create policy "Admin lee su propio registro"
on public.admin_users for select
to authenticated
using (user_id = (select auth.uid()));

-- 2. Función auxiliar de autorización estricta (usuario autenticado + MFA aal2 + admin activo)
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and (auth.jwt() ->> 'aal') = 'aal2'
    and exists (
      select 1
      from public.admin_users a
      where a.user_id = auth.uid()
        and a.activo = true
    );
$$;

-- 3. Tabla de auditoría inmutable desde cliente
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  accion text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  tabla text not null,
  registro_id text not null,
  datos_anteriores jsonb,
  datos_nuevos jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_log enable row level security;

drop policy if exists "Admin lee auditoría" on public.admin_audit_log;
create policy "Admin lee auditoría"
on public.admin_audit_log for select
to authenticated
using ((select public.is_active_admin()));

create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id text;
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  v_record_id := coalesce(
    (case when tg_op <> 'DELETE' then to_jsonb(new) ->> 'id' else null end),
    (case when tg_op <> 'INSERT' then to_jsonb(old) ->> 'id' else null end),
    'unknown'
  );

  insert into public.admin_audit_log (
    admin_user_id,
    accion,
    tabla,
    registro_id,
    datos_anteriores,
    datos_nuevos
  ) values (
    auth.uid(),
    tg_op,
    tg_table_name,
    v_record_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  return coalesce(new, old);
end;
$$;

-- 4. Mejoras en ordenes_taller: archivado lógico y código de seguimiento automático
alter table public.ordenes_taller
  add column if not exists archivada boolean not null default false;

create or replace function public.generate_codigo_seguimiento()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_chars constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_prefix text;
  v_suffix text;
  v_candidate text;
  v_i int;
  v_tries int := 0;
begin
  if new.codigo_seguimiento is not null and length(trim(new.codigo_seguimiento)) > 0 then
    new.codigo_seguimiento := upper(trim(new.codigo_seguimiento));
    return new;
  end if;

  v_prefix := 'PS-' || to_char(now(), 'YYMM') || '-';

  loop
    v_tries := v_tries + 1;
    v_suffix := '';
    for v_i in 1..4 loop
      v_suffix := v_suffix || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    v_candidate := v_prefix || v_suffix;

    exit when not exists (
      select 1 from public.ordenes_taller where codigo_seguimiento = v_candidate
    );

    if v_tries >= 20 then
      raise exception 'No se pudo generar un codigo_seguimiento único';
    end if;
  end loop;

  new.codigo_seguimiento := v_candidate;
  return new;
end;
$$;

drop trigger if exists trg_ordenes_codigo_seguimiento on public.ordenes_taller;
create trigger trg_ordenes_codigo_seguimiento
before insert on public.ordenes_taller
for each row execute function public.generate_codigo_seguimiento();

-- 5. Mejoras en solicitudes_contacto: notas_admin y actualización por columna
alter table public.solicitudes_contacto
  add column if not exists notas_admin text;

revoke update on table public.solicitudes_contacto from authenticated;
grant update (estado, notas_admin) on table public.solicitudes_contacto to authenticated;

-- 6. Bucket privado evidencias-taller y tabla orden_evidencias
insert into storage.buckets (id, name, public)
values ('evidencias-taller', 'evidencias-taller', false)
on conflict (id) do nothing;

drop policy if exists "Admin lee evidencias-taller" on storage.objects;
create policy "Admin lee evidencias-taller"
on storage.objects for select
to authenticated
using (
  bucket_id = 'evidencias-taller'
  and (select public.is_active_admin())
);

drop policy if exists "Admin sube evidencias-taller" on storage.objects;
create policy "Admin sube evidencias-taller"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'evidencias-taller'
  and (select public.is_active_admin())
);

create table if not exists public.orden_evidencias (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes_taller(id) on delete cascade,
  storage_path text not null,
  nota text,
  created_at timestamptz not null default now()
);

alter table public.orden_evidencias enable row level security;

drop policy if exists "Admin lee orden_evidencias" on public.orden_evidencias;
create policy "Admin lee orden_evidencias"
on public.orden_evidencias for select
to authenticated
using ((select public.is_active_admin()));

drop policy if exists "Admin inserta orden_evidencias" on public.orden_evidencias;
create policy "Admin inserta orden_evidencias"
on public.orden_evidencias for insert
to authenticated
with check ((select public.is_active_admin()));

-- 7. Políticas RLS granulares para los módulos administrativos
-- ordenes_taller
drop policy if exists "Admin lee ordenes_taller" on public.ordenes_taller;
create policy "Admin lee ordenes_taller"
on public.ordenes_taller for select
to authenticated
using ((select public.is_active_admin()));

drop policy if exists "Admin crea ordenes_taller" on public.ordenes_taller;
create policy "Admin crea ordenes_taller"
on public.ordenes_taller for insert
to authenticated
with check ((select public.is_active_admin()));

drop policy if exists "Admin actualiza ordenes_taller" on public.ordenes_taller;
create policy "Admin actualiza ordenes_taller"
on public.ordenes_taller for update
to authenticated
using ((select public.is_active_admin()))
with check ((select public.is_active_admin()));

-- solicitudes_contacto
drop policy if exists "Admin lee solicitudes_contacto" on public.solicitudes_contacto;
create policy "Admin lee solicitudes_contacto"
on public.solicitudes_contacto for select
to authenticated
using ((select public.is_active_admin()));

drop policy if exists "Admin actualiza solicitudes_contacto" on public.solicitudes_contacto;
create policy "Admin actualiza solicitudes_contacto"
on public.solicitudes_contacto for update
to authenticated
using ((select public.is_active_admin()))
with check ((select public.is_active_admin()));

-- servicios
drop policy if exists "Admin lee todos los servicios" on public.servicios;
create policy "Admin lee todos los servicios"
on public.servicios for select
to authenticated
using ((select public.is_active_admin()));

drop policy if exists "Admin crea servicios" on public.servicios;
create policy "Admin crea servicios"
on public.servicios for insert
to authenticated
with check ((select public.is_active_admin()));

drop policy if exists "Admin actualiza servicios" on public.servicios;
create policy "Admin actualiza servicios"
on public.servicios for update
to authenticated
using ((select public.is_active_admin()))
with check ((select public.is_active_admin()));

-- notificaciones_log
drop policy if exists "Admin lee notificaciones_log" on public.notificaciones_log;
create policy "Admin lee notificaciones_log"
on public.notificaciones_log for select
to authenticated
using ((select public.is_active_admin()));

-- 8. Triggers de auditoría
drop trigger if exists trg_audit_ordenes_taller on public.ordenes_taller;
create trigger trg_audit_ordenes_taller
after insert or update on public.ordenes_taller
for each row execute function public.log_admin_change();

drop trigger if exists trg_audit_solicitudes_contacto on public.solicitudes_contacto;
create trigger trg_audit_solicitudes_contacto
after insert or update on public.solicitudes_contacto
for each row execute function public.log_admin_change();

drop trigger if exists trg_audit_servicios on public.servicios;
create trigger trg_audit_servicios
after insert or update on public.servicios
for each row execute function public.log_admin_change();

-- 9. Índices compuestos para paginación móvil
create index if not exists idx_ordenes_archivada_estado_created
  on public.ordenes_taller (archivada, estado, created_at desc);

create index if not exists idx_solicitudes_estado_created
  on public.solicitudes_contacto (estado, created_at desc);

create index if not exists idx_notif_created
  on public.notificaciones_log (created_at desc);

create index if not exists idx_audit_created
  on public.admin_audit_log (created_at desc);

create index if not exists idx_orden_evidencias_orden_created
  on public.orden_evidencias (orden_id, created_at desc);
