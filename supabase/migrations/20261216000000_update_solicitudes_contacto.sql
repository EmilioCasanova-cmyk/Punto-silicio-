-- Agrega columnas estructuradas de servicio y tipo_equipo a solicitudes_contacto
alter table public.solicitudes_contacto
  add column if not exists servicio text,
  add column if not exists tipo_equipo text;
