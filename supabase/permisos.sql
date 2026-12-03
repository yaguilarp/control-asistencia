-- ════════════════════════════════════════════════════════════════
-- PERMISOS ESTÁNDAR DE SUPABASE sobre el esquema public
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
-- (corrige "permission denied for table" del rol service_role/anon)
-- ════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;

-- Servidor (service_role): control total
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Navegador (anon/authenticated): solo lectura (para Realtime y páginas públicas)
grant select on all tables in schema public to anon, authenticated;
-- Registro anónimo de asistencia desde el aula (check-in por QR)
grant insert on public.asistencia to anon;

-- Que las tablas futuras hereden estos permisos
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select on tables to anon, authenticated;
