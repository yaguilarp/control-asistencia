"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as datos from "./datos";
import { supabaseAuth } from "./supabase-auth";
import { leerFilasEstudiantes } from "./excel";
import { COOKIE_CARNET } from "./datos";

const COOKIE = "ca_admin";

export async function estaAutenticado() {
  const c = await cookies();
  return c.get(COOKIE)?.value === (process.env.ADMIN_PASSWORD || "admin123");
}

/** Usuarios válidos de docente/administrador (ADMIN_USUARIOS, por defecto admin y docente). */
function usuariosAdmin(): string[] {
  return (process.env.ADMIN_USUARIOS || "admin,docente").split(",").map(u => u.trim().toLowerCase()).filter(Boolean);
}

export async function iniciarSesion(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const usuario = String(formData.get("usuario") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!usuariosAdmin().includes(usuario)) return { error: "Usuario o contraseña incorrectos" };
  if (password !== (process.env.ADMIN_PASSWORD || "admin123")) return { error: "Usuario o contraseña incorrectos" };
  const c = await cookies();
  c.set(COOKIE, password, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  redirect("/admin");
}

export async function cerrarSesionAdmin() {
  const c = await cookies();
  c.delete(COOKIE);
  redirect("/ingresar");
}

async function requiereAdmin() {
  if (!(await estaAutenticado())) throw new Error("No autenticado");
}

export async function accionCrearGrupo(formData: FormData) {
  await requiereAdmin();
  const r = await datos.crearGrupo(String(formData.get("nombre") || ""), String(formData.get("descripcion") || ""));
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");
  return r;
}
export async function accionEditarGrupo(formData: FormData) {
  await requiereAdmin();
  const r = await datos.actualizarGrupo(Number(formData.get("id")), String(formData.get("nombre") || ""), String(formData.get("descripcion") || ""));
  revalidatePath("/admin/grupos");
  return r;
}
export async function accionCerrarGrupo(formData: FormData) {
  await requiereAdmin();
  const r = await datos.cerrarGrupo(Number(formData.get("id")));
  revalidatePath("/admin/grupos");
  return r;
}
export async function accionEliminarGrupo(formData: FormData) {
  await requiereAdmin();
  const r = await datos.eliminarGrupo(Number(formData.get("id")));
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");
  return r;
}
export async function accionAsignarGrupo(formData: FormData) {
  await requiereAdmin();
  const r = await datos.asignarGrupo(Number(formData.get("estudianteId")), Number(formData.get("grupoId")));
  revalidatePath("/admin/grupos");
  return r;
}
export async function accionCrearEstudiante(formData: FormData) {
  await requiereAdmin();
  const grupo = formData.get("grupoId");
  const r = await datos.crearEstudianteAdmin({
    cedula: String(formData.get("cedula") || ""),
    nombres: String(formData.get("nombres") || ""),
    apellidoPaterno: String(formData.get("apellidoPaterno") || ""),
    apellidoMaterno: String(formData.get("apellidoMaterno") || ""),
    telefono: String(formData.get("telefono") || ""),
    correo: String(formData.get("correo") || ""),
    carrera: String(formData.get("carrera") || ""),
    grupoId: grupo ? Number(grupo) : null,
  });
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");
  return r;
}
export async function accionEditarEstudiante(formData: FormData) {
  await requiereAdmin();
  const grupo = formData.get("grupoId");
  const r = await datos.actualizarEstudianteAdmin(Number(formData.get("id")), {
    cedula: String(formData.get("cedula") || ""),
    nombres: String(formData.get("nombres") || ""),
    apellidoPaterno: String(formData.get("apellidoPaterno") || ""),
    apellidoMaterno: String(formData.get("apellidoMaterno") || ""),
    telefono: String(formData.get("telefono") || ""),
    correo: String(formData.get("correo") || ""),
    carrera: String(formData.get("carrera") || ""),
    grupoId: grupo === "" ? null : grupo !== null ? Number(grupo) : undefined,
  });
  revalidatePath("/admin/grupos");
  return r;
}
export async function accionAbrirSesion(formData: FormData) {
  await requiereAdmin();
  const r = await datos.abrirSesion(Number(formData.get("id")));
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/en-vivo");
  return r;
}
export async function accionCerrarSesion(formData: FormData) {
  await requiereAdmin();
  const r = await datos.cerrarSesion(Number(formData.get("id")));
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/en-vivo");
  return r;
}
export async function accionCancelarSesion(formData: FormData) {
  await requiereAdmin();
  const r = await datos.cancelarSesion(Number(formData.get("id")));
  revalidatePath("/admin/grupos");
  return r;
}
export async function accionProgramarSesion(formData: FormData) {
  await requiereAdmin();
  const r = await datos.crearSesion(
    Number(formData.get("grupoId")), String(formData.get("tema") || ""),
    Number(formData.get("duracion") || 90),
    formData.get("fecha") && formData.get("hora")
      ? `${formData.get("fecha")}T${formData.get("hora")}` : undefined,
    String(formData.get("enlaceVirtual") || "") || undefined,
  );
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/en-vivo");
  return r;
}
export async function accionProgramarSesionLote(formData: FormData) {
  await requiereAdmin();
  const r = await datos.crearSesionesLote({
    grupoIds: formData.getAll("grupoIds").map(v => Number(v)),
    diasSemana: formData.getAll("dias").map(v => Number(v)),
    hora: String(formData.get("hora") || ""),
    duracionMin: Number(formData.get("duracion") || 90),
    tema: String(formData.get("tema") || ""),
    enlaceVirtual: String(formData.get("enlaceVirtual") || "") || undefined,
    fechaDesde: String(formData.get("fechaDesde") || ""),
    fechaHasta: String(formData.get("fechaHasta") || ""),
  });
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/en-vivo");
  return r;
}
export async function accionCambiarAsistencia(sesionId: number, estudianteId: number, presente: boolean) {
  await requiereAdmin();
  const r = await datos.cambiarAsistencia({ sesionId, estudianteId, presente });
  revalidatePath("/admin/reportes");
  revalidatePath("/admin");
  return r;
}
export async function accionRegistrarAsistencia(_prev: unknown, formData: FormData) {
  const r = await datos.marcarAsistencia({
    codigoGrupo: String(formData.get("codigoGrupo") || "") || undefined,
    codigo: String(formData.get("codigo") || "") || undefined,
    cedula: String(formData.get("cedula") || "") || undefined,
    token: String(formData.get("token") || "") || undefined,
  });
  revalidatePath("/admin/en-vivo");
  return r;
}
export async function accionGuardarParametros(_prev: unknown, formData: FormData) {
  await requiereAdmin();
  const lista: { clave: string; valor: string }[] = [];
  for (const [clave, valor] of formData.entries()) lista.push({ clave, valor: String(valor) });
  await datos.guardarParametros(lista);
  revalidatePath("/admin/sistema");
  return { ok: true };
}

export async function accionesReportes() { /* espacio para futuras acciones */ }

export async function accionMarcarPortal(_prev: unknown, formData: FormData) {
  const r = await datos.marcarAsistencia({
    codigo: String(formData.get("codigo") || ""),
    token: String(formData.get("token") || ""),
  });
  revalidatePath("/e");
  return r;
}

export async function accionRegistrarEstudiante(_prev: unknown, formData: FormData): Promise<{ error?: string; mensaje?: string; usuario?: string }> {
  const r = await datos.registrarEstudiante({
    cedula: String(formData.get("cedula") || ""),
    nombres: String(formData.get("nombres") || ""),
    apellidoPaterno: String(formData.get("apellidoPaterno") || ""),
    apellidoMaterno: String(formData.get("apellidoMaterno") || ""),
    telefono: String(formData.get("telefono") || "") || undefined,
    correo: String(formData.get("correo") || "") || undefined,
  });
  if ("error" in r && r.error) return { error: r.error };
  const ok = r as { mensaje: string; estudiante: { cedula: string } };
  return { mensaje: ok.mensaje, usuario: ok.estudiante.cedula };
}

/* ══════════════ Cuentas de estudiante ══════════════ */

export type FichaEncontrada = { cedula: string; nombre: string; grupo: string; carrera: string | null; origen: string };

/** Busca la ficha por carnet para mostrarla antes de asociar la cuenta. */
export async function accionBuscarFicha(formData: FormData): Promise<{ error?: string; ficha?: FichaEncontrada }> {
  const r = await datos.buscarFichaPorCedula(String(formData.get("cedula") || ""));
  if ("error" in r && r.error) return { error: r.error };
  return { ficha: r as FichaEncontrada };
}

/** Asocia la cuenta autenticada con la ficha indicada por carnet. */
export async function accionVincularEstudiante(cedula: string): Promise<{ error?: string }> {
  const user = await datos.usuarioActual();
  if (!user) return { error: "No hay sesión activa. Vuelve a ingresar." };
  const r = await datos.vincularEstudiante({ userId: user.id, email: user.email ?? undefined, cedula });
  if ("error" in r && r.error) return { error: r.error };
  revalidatePath("/estudiante");
  return {};
}

/** Ingreso del estudiante: valida el carnet y abre la sesión con una cookie. */
export async function accionIngresarPorCarnet(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const r = await datos.validarCarnet(String(formData.get("cedula") || ""));
  if ("error" in r && r.error) return { error: r.error };
  const c = await cookies();
  c.set(COOKIE_CARNET, (r as { estudiante: { cedula: string } }).estudiante.cedula, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8,
  });
  const next = String(formData.get("next") || "");
  redirect(next.startsWith("/") ? next : "/estudiante");
}

/** Actualiza el perfil desde el portal (reglas de bloqueo según el origen de la ficha). */
export async function accionActualizarPerfil(_prev: unknown, formData: FormData): Promise<{ error?: string; mensaje?: string }> {
  const user = await datos.usuarioActual();
  if (!user) return { error: "No hay sesión activa" };
  const cambios: Record<string, string> = {};
  for (const campo of ["nombres", "apellidoPaterno", "apellidoMaterno", "telefono", "correo"]) {
    if (formData.has(campo)) cambios[campo] = String(formData.get(campo) || "");
  }
  const r = await datos.actualizarPerfil({ userId: user.id, datos: cambios });
  if ("error" in r && r.error) return { error: r.error };
  revalidatePath("/estudiante");
  return { mensaje: "Datos actualizados correctamente" };
}

/** Check-in con el estudiante de la sesión actual (cuenta autenticada o carnet sin auth). */
export async function accionRegistrarAsistenciaAuth(_prev: unknown, formData: FormData) {
  const ficha = await datos.estudianteSesionActual();
  if (!ficha) return { error: "Tu sesión expiró. Vuelve a ingresar." };
  const r = await datos.marcarAsistencia({
    codigoGrupo: String(formData.get("codigoGrupo") || "") || undefined,
    codigo: String(formData.get("codigo") || "") || undefined,
    cedula: ficha.cedula,
  });
  revalidatePath("/estudiante");
  revalidatePath("/admin/en-vivo");
  return r;
}

/** Cierra la sesión del estudiante (Supabase Auth) y regresa al ingreso. */
export async function accionSalirEstudiante() {
  const supabase = await supabaseAuth();
  await supabase.auth.signOut();
  redirect("/estudiante/ingresar");
}

/* ══════════════ Importación de la lista oficial (Excel) ══════════════ */

export async function accionImportarEstudiantes(_prev: unknown, formData: FormData): Promise<Partial<datos.ResumenImportacion> & { hojas?: string[]; error?: string }> {
  try {
    await requiereAdmin();
  } catch {
    return { error: "No autenticado" };
  }
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { error: "Selecciona el archivo .xlsx de la lista oficial" };
  if (!/\.(xlsx|xlsm|xls)$/i.test(archivo.name)) return { error: "El archivo debe ser un Excel (.xlsx)" };
  if (archivo.size > 10 * 1024 * 1024) return { error: "El archivo supera el límite de 10 MB" };

  let extraido;
  try {
    extraido = leerFilasEstudiantes(Buffer.from(await archivo.arrayBuffer()));
  } catch (e) {
    return { error: "No se pudo leer el archivo Excel: " + (e as Error).message };
  }
  if (!extraido.filas.length)
    return { error: `No se encontraron filas de estudiantes (cabecera «CI» y «Apellidos y Nombres»). Hojas leídas: ${extraido.hojas.join(", ") || "ninguna"}` };

  const resumen = await datos.importarDesdeExcel(extraido.filas);
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");
  revalidatePath("/admin/sistema");
  return { ...resumen, hojas: extraido.hojas };
}
