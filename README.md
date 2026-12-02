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
- Registro de datos personales desde `/acceso` (sin grupo: se asigna al registrar asistencia con el QR de la clase)
- Registro de asistencia por **QR de la clase** (cédula o QR personal) o desde su **portal personal** (`/e/token`)
- Panel con bienvenida, barra de progreso hacia el 80%, **calendario del curso** (con exámenes) e historial
- El registro solo se permite **dentro del tiempo programado** de la clase y **una sola vez** por sesión

## 🚀 Puesta en marcha

### 1. Base de datos (Supabase)
1. Crea un proyecto en [supabase.com](https://supabase.com)
2. Abre **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo
   (crea las tablas, parámetros iniciales, políticas RLS y habilita Realtime)

### 2. Variables de entorno
Copia `.env.example` a `.env.local` y completa:

| Variable | Dónde obtenerla |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Settings → API (publishable/anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (service_role) — **solo servidor** |
| `ADMIN_PASSWORD` | Contraseña que usarás en `/ingresar` |

### 3. Ejecutar
```bash
npm install
npm run dev        # desarrollo → http://localhost:3000
# producción
npm run build && npm start
```

### 4. Ingresar
- `/ingresar` — acceso del administrador (`ADMIN_PASSWORD`)
- `/acceso` — registro de nuevos estudiantes (solo datos personales)
- El QR de cada grupo apunta a `/g/{codigo}` — escanéalo con el teléfono para registrar asistencia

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
│   ├── ingresar/            # login del administrador
│   ├── acceso/              # registro de estudiantes (solo datos personales)
│   ├── admin/               # panel: tablero, grupos, en vivo, reportes, sistema
│   ├── s/[codigo]/          # check-in por QR de sesión
│   ├── g/[codigo]/          # página del QR permanente del grupo
│   ├── e/[token]/           # portal personal del estudiante
│   └── api/reportes/…/csv   # exportación CSV
├── lib/
│   ├── supabase.ts          # clientes (server con service_role / browser publishable)
│   ├── datos.ts             # capa de datos y reglas de negocio (server-side)
│   └── acciones.ts          # server actions (login, CRUD, asistencia…)
├── supabase/schema.sql      # esquema + RLS + realtime + parámetros
└── .env.example
```

## 🔒 Seguridad
- El acceso a datos del servidor usa la **service_role key** (nunca sale del servidor)
- RLS habilitado en todas las tablas; políticas públicas limitadas a lectura + registro de asistencia anónimo
- `.env*.local` está en `.gitignore` — nunca subir credenciales
- Para endurecer en producción: restringir SELECT de `estudiante` a usuarios autenticados

## 📄 Licencia
Uso educativo.
