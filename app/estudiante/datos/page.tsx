import { redirect } from "next/navigation";
import { estudianteSesionActual, panelDe } from "@/lib/datos";
import FormularioPerfil from "../FormularioPerfil";

export const dynamic = "force-dynamic";

/** Actualización de datos del estudiante (celular y correo en fichas oficiales). */
export default async function PaginaActualizarDatos() {
  const ficha = await estudianteSesionActual();
  if (!ficha) redirect("/ingresar");

  const panel = await panelDe(ficha.id);
  const { datos } = panel as unknown as {
    datos: { nombre: string; cedula: string; grupo: string; grupoId: number | null; token: string };
  };

  return (
    <div className="contenedor" style={{ maxWidth: 820 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <a className="btn ghost small" href="/estudiante">← Volver a mi portal</a>
        <a className="btn ghost small" href="/estudiante/salir">Cerrar sesión</a>
      </div>

      <div className="card centro">
        <h1>👤 Actualizar datos</h1>
        <p className="muted" style={{ margin: "2px 0 0" }}>
          <b>{datos.nombre}</b> · CI <b>{ficha.cedula}</b>
        </p>
      </div>

      <div className="card">
        <FormularioPerfil
          origen={ficha.origen}
          cedula={ficha.cedula}
          nombres={ficha.nombres}
          paterno={ficha.apellido_paterno}
          materno={ficha.apellido_materno}
          carrera={ficha.carrera}
          grupo={datos.grupo}
          telefono={ficha.telefono}
          correo={ficha.correo}
        />
      </div>
    </div>
  );
}
