import { redirect } from "next/navigation";
import { autenticacionSistema, estudianteSesionActual } from "@/lib/datos";
import FormularioUnico from "./FormularioUnico";

export const dynamic = "force-dynamic";

/**
 * Formulario de autenticación ÚNICO del sistema (estudiante, docente y
 * administrador). La pestaña del estudiante se adapta al modo configurado:
 * carnet (autenticacion_sistema = 0) o cuenta Google/correo (= 1).
 */
export default async function PaginaIngresar({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; next?: string }>;
}) {
  const { tab, next } = await searchParams;
  const destino = next?.startsWith("/") ? next : "";
  const modoAutenticado = await autenticacionSistema();

  // Si ya hay sesión activa, entrar directo.
  if (!modoAutenticado) {
    const ficha = await estudianteSesionActual();
    if (ficha) redirect(destino || "/estudiante");
  }

  return (
    <div
      className="centrado"
      style={{
        flexDirection: "column",
        gap: 16,
        background: "linear-gradient(160deg, #eff6ff 0%, #f7f8fa 45%, #eef2ff 100%)",
      }}
    >
      <div className="centro">
        <div style={{ fontSize: 40 }}>🎓</div>
        <h1 style={{ fontSize: 22 }}>Control de Asistencia</h1>
        <p className="muted" style={{ margin: 0 }}>USFX · Preuniversitario 2027</p>
      </div>

      <div className="tarjeta-login" style={{ maxWidth: 420, boxShadow: "0 14px 40px rgba(37, 99, 235, .10)" }}>
        <h2 style={{ fontSize: 17 }}>Ingresar al sistema</h2>
        <p className="muted" style={{ margin: "4px 0 12px", fontSize: 13 }}>
          Elegí tu perfil para continuar
        </p>
        <FormularioUnico
          modoAutenticado={modoAutenticado}
          inicial={tab === "docente" ? "docente" : "estudiante"}
          next={destino}
        />
        <p className="muted" style={{ marginTop: 14, fontSize: 12.5 }}>
          ¿Estudiante nuevo y no figurás en la base? <a href="/acceso">Registrate acá</a>
        </p>
      </div>
    </div>
  );
}
