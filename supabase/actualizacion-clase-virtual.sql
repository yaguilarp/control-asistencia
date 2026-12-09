-- ════════════════════════════════════════════════════════════════
-- CLASE VIRTUAL + MODO DE AUTENTICACIÓN
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
-- (idempotente: puede ejecutarse varias veces)
-- ════════════════════════════════════════════════════════════════

-- Enlace de la reunión virtual (Google Meet) que configura el docente
-- al programar la sesión; visible para el estudiante en su portal.
alter table sesion_clase add column if not exists enlace_virtual text;

-- autenticacion_sistema: 1 = requiere cuenta (Google/correo);
--                        0 = acceso directo por carnet, sin autenticación (por defecto).
-- Si la variable no existe, el sistema funciona en modo 0 (sin autenticación).
insert into parametro (clave, valor, descripcion) values
  ('autenticacion_sistema', '0', 'Autenticación del sistema: 1 = requiere cuenta (Google/correo); 0 = acceso directo por carnet, sin autenticación'),
  ('MinAnticipacion', '20', 'Minutos antes de la hora programada en que se habilita el registro de asistencia (y el enlace de la clase virtual)')
on conflict (clave) do nothing;

-- Zona horaria para interpretar las fechas/horas programadas por el docente
-- (importante en despliegues cuyo servidor corre en UTC, como Vercel).
insert into parametro (clave, valor, descripcion) values
  ('zona_horaria', 'America/La_Paz', 'Zona horaria del instituto para programar sesiones (por defecto Bolivia, UTC-4)')
on conflict (clave) do nothing;
