-- ════════════════════════════════════════════════════════════════
-- MÓDULO ESTUDIANTE — actualización del esquema existente
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
-- (idempotente: puede ejecutarse varias veces sin efecto secundario)
-- ════════════════════════════════════════════════════════════════

-- Cuenta de acceso (auth.users) vinculada a la ficha del estudiante
alter table estudiante add column if not exists user_id  uuid references auth.users(id);

-- Origen del dato: 'Excel' (lista oficial → todo bloqueado salvo celular y correo)
-- o 'Autoregistro' (el estudiante puede completar sus datos personales)
alter table estudiante add column if not exists origen   text not null default 'Autoregistro';

-- Carrera (columna nueva del Excel oficial)
alter table estudiante add column if not exists carrera  text;

-- Una cuenta de acceso puede estar vinculada a una sola ficha
create unique index if not exists estudiante_user_id_idx on estudiante(user_id);

-- Acelera las consultas por grupo
create index if not exists estudiante_grupo_id_idx on estudiante(grupo_id);
