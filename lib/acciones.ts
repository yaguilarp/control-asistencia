"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as datos from "./datos";

const COOKIE = "ca_admin";

export async function estaAutenticado() {
  const c = await cookies();
  return c.get(COOKIE)?.value === (process.env.ADMIN_PASSWORD || "admin123");
}

export async function iniciarSesion(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const password = String(formData.get("password") || "");
  if (password !== (process.env.ADMIN_PASSWORD || "admin123")) return { error: "Contraseña incorrecta" };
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
  );
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/en-vivo");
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
