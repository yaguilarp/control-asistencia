# 🎓 Control de Asistencia — Next.js + Supabase

Sistema de control de asistencia estudiantil con **códigos QR**, construido con **Next.js (App Router, Server-Side Rendering)** y **Supabase** (PostgreSQL + Realtime).

## ✨ Funcionalidades

**Administrador**
- Tablero con indicadores consolidados (estudiantes, promedio, habilitados/en riesgo, top inasistencias, mejores)
- Grupos: crear (código automático), editar, cerrar y eliminar (solo cerrados)
- Estudiantes: **lista informativa** — se crean únicamente desde el formulario de acceso
- Sesiones: **abrir ahora** o **programar** con fecha y hora (apertura automática); no se permiten solapes de horario
- **QR permanente del grupo** con descarga en PDF; al escanearlo se registra la asistencia vigente y el grupo se asigna automáticamente
- Sesión en vivo con **tiempo real (Supabase Realtime)**: feed de registros, cuenta regresiva y cierre
- Reportes por grupo: gráfico de % por sesión, tabla acumulada, historial por estudiante, simulador de habilitación y **exportación CSV**
- Sistema: parámetros configurables (umbral 80%, fechas del periodo y exámenes) y auditoría de operaciones

**Estudiante**
- **Cuenta propia**: ingreso con **Google OAuth** o **correo + contraseña** (crear cuenta solo pide correo y contraseña)
- **Asociación post-ingreso por carnet**: iniciada la sesión, el estudiante ingresa su **CI**; si figura en la base, se muestra su ficha (nombre, grupo, carrera) para confirmar y asociar la cuenta. Si el correo de la cuenta coincide con el de la lista oficial, la vinculación es automática
- Registro de datos personales desde `/acceso` (sin grupo: se asigna al registrar asistencia con el QR de la clase)
- Registro de asistencia por **QR de la clase** — requiere **sesión iniciada** — o desde su **portal** (`/estudiante`)
- **Perfil con reglas de bloqueo**: ficha de la lista oficial → solo celular y correo editables; autoregistro → datos personales editables (nunca CI, carrera ni grupo)
- Panel con bienvenida, barra de progreso hacia el 80%, **calendario del curso** (con exámenes), historial y simulador
- El registro solo se permite **dentro del tiempo programado** de la clase y **una sola vez** por sesión

**Importación de la lista oficial (Excel)**
- `/admin/sistema` → subir el `.xlsx` (una hoja por grupo; columnas: *CI · Apellidos y Nombres · Grupo · Carrera · Nro. Celular · email*)
- Los grupos se crean/reutilizan con el **nombre exacto del Excel**; los estudiantes se emparejan por **CI**
- Si el CI ya existía (autoregistro), la lista oficial **sobrescribe los datos canónicos** y el estudiante queda bloqueado salvo celular y correo

## 🚀 Puesta en marcha

### 1. Base de datos (Supabase)
1. Crea un proyecto en [supabase.com](https://supabase.com)
2. Abre **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo
   (crea las tablas, parámetros iniciales, políticas RLS y habilita Realtime)
3. Si tu proyecto ya existía antes del módulo de cuentas, ejecuta también
   [`supabase/actualizacion-modulo-estudiante.sql`](supabase/actualizacion-modulo-estudiante.sql)

### 2. Autenticación de estudiantes (Google OAuth)
1. **Google Cloud Console** → *APIs y servicios → Credenciales → Crear credenciales → ID de cliente OAuth* (tipo *Aplicación web*)
   - URI de redirección autorizada: `https://TU-PROYECTO.supabase.co/auth/v1/callback`
2. **Supabase Dashboard** → *Authentication → Providers → Google*: habilítalo y pega el *Client ID* y *Client Secret*
3. **Supabase Dashboard** → *Authentication → URL Configuration*: agrega como redirect URLs
   `http://localhost:3000/estudiante/callback` (y la URL de producción)
4. *(Opcional)* En *Authentication → Sign In / Up*, ajusta la confirmación por correo para el alta con email

### 3. Variables de entorno
Copia `.env.example` a `.env.local` y completa:

| Variable | Dónde obtenerla |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Settings → API (publishable/anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (service_role) — **solo servidor** |
| `ADMIN_PASSWORD` | Contraseña que usarás en `/ingresar` |

### 4. Ejecutar
```bash
npm install
npm run dev        # desarrollo → http://localhost:3000
# producción
npm run build && npm start
```

### 5. Ingresar
- `/ingresar` — acceso del administrador (`ADMIN_PASSWORD`)
- `/estudiante/ingresar` — **acceso del estudiante** (Google OAuth o correo + contraseña)
- `/acceso` — registro de nuevos estudiantes sin ficha (solo datos personales)
- El QR de cada grupo apunta a `/g/{codigo}` — al escanearlo, el estudiante inicia sesión y registra su asistencia
- `/admin/sistema` — importar la lista oficial de estudiantes (Excel)

> **Nota sobre `localhost`:** los QR usan el dominio desde el que se abre la app. Para probar con
> teléfonos en tu red, accede desde el teléfono con la IP del servidor (ej. `http://192.168.1.x:3000`)
> — o despliega la app (ver abajo) y el QR funcionará desde cualquier lugar.

## ☁️ Despliegue (Vercel)
1. Sube el repo a GitHub y conéctalo en [vercel.com](https://vercel.com)
2. Configura las variables de entorno del `.env.local` en Vercel (Settings → Environment Variables)
3. Listo: al abrir la URL de producción, los QR ya funcionarán desde cualquier teléfono

## 🗂 Estructura
```
asistencia-next/
├── app/
│   ├── layout.tsx, page.tsx, globals.css
│   ├── middleware.ts (raíz) # refresco de sesión + guardia de /estudiante
│   ├── ingresar/            # login del administrador
│   ├── acceso/              # registro de estudiantes (solo datos personales)
│   ├── estudiante/          # ingreso (Google/correo), callback, vinculación y portal con perfil
│   ├── admin/               # panel: tablero, grupos, en vivo, reportes, sistema (importación Excel)
│   ├── s/[codigo]/          # check-in por QR de sesión
│   ├── g/[codigo]/          # página del QR permanente del grupo
│   ├── e/[token]/           # portal personal por enlace (legado)
│   └── api/reportes/…/csv   # exportación CSV
├── lib/
│   ├── supabase.ts          # cliente server (service_role) y browser (realtime)
│   ├── supabase-auth.ts     # cliente Supabase Auth ligado a cookies (servidor)
│   ├── excel.ts             # parser de la lista oficial (.xlsx)
│   ├── datos.ts             # capa de datos y reglas de negocio (server-side)
│   └── acciones.ts          # server actions (login, CRUD, asistencia, perfil, importación…)
├── supabase/schema.sql      # esquema + RLS + realtime + parámetros
├── supabase/actualizacion-modulo-estudiante.sql  # migración del módulo de cuentas
└── .env.example
```

## 🔒 Seguridad
- El acceso a datos del servidor usa la **service_role key** (nunca sale del servidor)
- Las cuentas de estudiantes usan **Supabase Auth** (OAuth Google / correo) con sesiones por cookie httpOnly
- Vinculación cuenta ↔ ficha: única por diseño (índice único en `estudiante.user_id`) y verificada con **CI + celular**
- RLS habilitado en todas las tablas; políticas públicas limitadas a lectura + registro de asistencia
- `.env*.local` está en `.gitignore` — nunca subir credenciales
- Para endurecer en producción: restringir SELECT de `estudiante` a usuarios autenticados

## 📄 Licencia
Uso educativo.
