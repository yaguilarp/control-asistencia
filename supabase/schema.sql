-- ════════════════════════════════════════════════════════════════
-- Control de Asistencia — Esquema de Supabase (PostgreSQL)
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
-- ════════════════════════════════════════════════════════════════

-- ── GRUPO ────────────────────────────────────────────────────────
create table if not exists grupo (
  id          bigint generated always as identity primary key,
  codigo      text unique not null,
  nombre      text not null,
  descripcion text,
  fecha_inicio date,
  fecha_fin   date,
  estado      text not null default 'Activo'
);

-- ── ESTUDIANTE ───────────────────────────────────────────────────
create table if not exists estudiante (
  id                bigint generated always as identity primary key,
  cedula            text unique not null,
  nombres           text not null,
  apellido_paterno  text default '',
  apellido_materno  text,
  apellidos_nombres text,                       -- texto original "Apellidos y Nombres" (integridad del dato)
  telefono          text,
  correo            text,
  token             text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 32),
  activo            boolean not null default true,
  grupo_id          bigint references grupo(id)
);

-- ── SESION_CLASE ─────────────────────────────────────────────────
create table if not exists sesion_clase (
  id              bigint generated always as identity primary key,
  grupo_id        bigint not null references grupo(id),
  numero          int not null,
  codigo          text unique not null,
  tema            text,
  inicio          timestamptz not null,
  cierre_previsto timestamptz,
  cerrada_at      timestamptz,
  estado          text not null default 'Abierta'   -- Programada | Abierta | Cerrada | Cancelada
);

-- ── ASISTENCIA (máx. un registro por estudiante y sesión) ───────
create table if not exists asistencia (
  id             bigint generated always as identity primary key,
  sesion_id      bigint not null references sesion_clase(id),
  estudiante_id  bigint not null references estudiante(id),
  fecha_registro timestamptz not null default now(),
  estado         text not null default 'Presente',  -- Presente | Ausente
  metodo_registro text not null default 'QR',       -- QR | Ingreso | Manual | Cierre
  observacion    text,
  unique (sesion_id, estudiante_id)
);

-- ── ALERTA (notificaciones automáticas) ─────────────────────────
create table if not exists alerta (
  id       bigint generated always as identity primary key,
  grupo_id bigint references grupo(id),
  tipo     text not null,     -- Inasistencia | Riesgo | Consecutivas | ProximoLimite | Habilitado | Info
  nivel    text not null default 'Info',  -- Critica | Advertencia | Info
  mensaje  text not null,
  fecha    timestamptz not null default now(),
  leida    boolean not null default false
);

-- ── PARAMETRO (configuración institucional) ─────────────────────
create table if not exists parametro (
  clave       text primary key,
  valor       text not null,
  descripcion text
);
insert into parametro (clave, valor, descripcion) values
  ('UmbralHabilitacion', '80', 'Porcentaje mínimo de asistencia para habilitarse al examen final'),
  ('InasistenciasConsecutivasAlerta', '2', 'Inasistencias consecutivas que generan alerta crítica'),
  ('InasistenciasTotalesAlerta', '4', 'Inasistencias totales que generan alerta crítica'),
  ('MargenProximoLimite', '5', 'Puntos sobre el umbral considerados próximo a perder la habilitación'),
  ('PeriodoInicio', '2026-11-09', 'Inicio del periodo de clases (lunes a viernes)'),
  ('PeriodoFin', '2027-01-20', 'Fin del periodo de clases'),
  ('Examen1Fecha', '2026-12-18', 'Fecha del 1er examen de evaluación'),
  ('Examen2Fecha', '2027-01-20', 'Fecha de la 2da evaluación'),
  ('MinAnticipacion', '20', 'Minutos antes de la hora programada en que se habilita el registro de asistencia (y el enlace de la clase virtual)')
on conflict (clave) do nothing;

-- ── AUDITORIA (modificaciones manuales y operaciones sensibles) ─
create table if not exists auditoria (
  id      bigint generated always as identity primary key,
  fecha   timestamptz not null default now(),
  usuario text not null,
  accion  text not null,
  detalle text not null
);

-- ── Realtime: habilita las tablas para actualizaciones en vivo ──
alter publication supabase_realtime add table asistencia;
alter publication supabase_realtime add table sesion_clase;

-- ── Seguridad (RLS) ─────────────────────────────────────────────
-- El servidor usa la service_role key (bypassa RLS).
-- Estas políticas permiten al navegador: suscribirse en tiempo real
-- (SELECT) y registrar asistencia anónimamente desde el aula (INSERT).
alter table grupo            enable row level security;
alter table estudiante       enable row level security;
alter table sesion_clase     enable row level security;
alter table asistencia       enable row level security;
alter table alerta           enable row level security;
alter table parametro        enable row level security;
alter table auditoria        enable row level security;

create policy "lectura_publica" on grupo        for select to anon, authenticated using (true);
create policy "lectura_publica" on estudiante   for select to anon, authenticated using (true);
create policy "lectura_publica" on sesion_clase for select to anon, authenticated using (true);
create policy "lectura_publica" on parametro    for select to anon, authenticated using (true);
create policy "lectura_publica" on asistencia   for select to anon, authenticated using (true);

-- Registro anónimo de asistencia desde el aula (check-in por QR)
create policy "registro_asistencia" on asistencia for insert to anon with check (true);

-- NOTA de seguridad: estas políticas son deliberadamente permisivas para
-- simplificar el uso del aula. En producción institucional se recomienda
-- restringir SELECT de estudiante (datos personales) a usuarios autenticados.

-- ════════════════════════════════════════════════════════════════
-- MÓDULO ESTUDIANTE (cuentas con Supabase Auth) + LISTA OFICIAL
-- (ver también actualizacion-modulo-estudiante.sql)
-- ════════════════════════════════════════════════════════════════
alter table estudiante add column if not exists user_id  uuid references auth.users(id);
alter table estudiante add column if not exists origen   text not null default 'Autoregistro';  -- 'Excel' | 'Autoregistro'
alter table estudiante add column if not exists carrera  text;

-- Una cuenta de acceso puede estar vinculada a una sola ficha
create unique index if not exists estudiante_user_id_idx on estudiante(user_id);
-- Acelera las consultas por grupo
create index if not exists estudiante_grupo_id_idx on estudiante(grupo_id);

-- ── CLASE VIRTUAL + MODO DE AUTENTICACIÓN ───────────────────────
-- Enlace de la reunión virtual (Google Meet) configurado por el docente
alter table sesion_clase add column if not exists enlace_virtual text;
-- 1 = requiere cuenta (Google/correo); 0 = acceso directo por carnet (por defecto)
insert into parametro (clave, valor, descripcion) values
  ('autenticacion_sistema', '0', 'Autenticación del sistema: 1 = requiere cuenta (Google/correo); 0 = acceso directo por carnet, sin autenticación'),
  ('zona_horaria', 'America/La_Paz', 'Zona horaria del instituto para programar sesiones (por defecto Bolivia, UTC-4)')
on conflict (clave) do nothing;
