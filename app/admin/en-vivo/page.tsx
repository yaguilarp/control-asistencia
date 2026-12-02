import { sesionesAbiertas, detalleSesion } from "@/lib/datos";
import EnVivoCliente from "./EnVivoCliente";

export const dynamic = "force-dynamic";

export default async function PaginaEnVivo({ searchParams }: { searchParams: Promise<{ sesion?: string }> }) {
  const { sesion: sesionParam } = await searchParams;
  const abiertas = await sesionesAbiertas();
  const detalles: Record<number, Awaited<ReturnType<typeof detalleSesion>>> = {};
  for (const s of abiertas) detalles[s.id] = await detalleSesion(s.id);
  const seleccionada = sesionParam && detalles[Number(sesionParam)] ? Number(sesionParam) : abiertas[0]?.id ?? null;

  return (
    <>
      <h1>📱 Sesión en vivo</h1>
      <EnVivoCliente abiertas={abiertas} detalles={detalles} seleccionada={seleccionada} />
    </>
  );
}
