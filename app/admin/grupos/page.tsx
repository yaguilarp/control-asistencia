import { listarGrupos } from "@/lib/datos";
import { listarEstudiantes, listarSesiones, estudiantesSinGrupo, parametros } from "@/lib/datos";
import GruposCliente from "./GruposCliente";

export const dynamic = "force-dynamic";

export default async function PaginaGrupos() {
  const grupos = await listarGrupos();
  const { zona_horaria } = await parametros();
  // Sesiones del primer grupo renderizadas en servidor: la primera vista
  // llega completa con el HTML y no sufre el cold start del server action.
  const sesionesIniciales = grupos.length ? await listarSesiones(grupos[0].id) : [];

  async function cargarEstudiantes(grupoId: number) {
    "use server";
    return listarEstudiantes(grupoId);
  }
  async function cargarSesiones(grupoId: number) {
    "use server";
    return listarSesiones(grupoId);
  }
  async function cargarSinGrupo() {
    "use server";
    return estudiantesSinGrupo();
  }

  return (
    <>
      <h1>Grupos</h1>
      <GruposCliente
        grupos={grupos}
        cargarEstudiantes={cargarEstudiantes}
        cargarSesiones={cargarSesiones}
        cargarSinGrupo={cargarSinGrupo}
        sesionesIniciales={sesionesIniciales}
        zona={zona_horaria || "America/La_Paz"}
      />
    </>
  );
}
