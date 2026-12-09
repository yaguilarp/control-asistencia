import { redirect } from "next/navigation";

/** Ruta mantenida por compatibilidad: el formulario único vive en la raíz «/». */
export default async function PaginaIngresar({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; next?: string }>;
}) {
  const { tab, next } = await searchParams;
  const params = new URLSearchParams();
  if (tab === "docente") params.set("tab", "docente");
  if (next?.startsWith("/")) params.set("next", next);
  const qs = params.toString();
  redirect(`/${qs ? "?" + qs : ""}`);
}
