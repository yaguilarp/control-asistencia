import { redirect } from "next/navigation";

/**
 * Ruta mantenida por compatibilidad: el formulario de autenticación es único
 * y vive en /ingresar (pestaña «Estudiante»).
 */
export default async function PaginaIngresarEstudiante({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const destino = next?.startsWith("/") ? `?next=${encodeURIComponent(next)}` : "";
  redirect(`/ingresar${destino}`);
}
