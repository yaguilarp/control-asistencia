import { redirect } from "next/navigation";
import { autenticacionSistema, estudianteAutenticado, estudianteSesionActual, usuarioActual } from "@/lib/datos";
import FormularioCarnet from "./FormularioCarnet";
import FormularioIngresar from "./FormularioIngresar";

export const dynamic = "force-dynamic";

/**
 * Ingreso del estudiante según el modo del sistema:
 *  · autenticacion_sistema = 0 (por defecto) → formulario de carnet, sin autenticación
 *  · autenticacion_sistema = 1 → Google OAuth o correo/contraseña
 */
export default async function PaginaIngresarEstudiante({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const destino = next?.startsWith("/") ? next : "/estudiante";
  const modoAutenticado = await autenticacionSistema();

  if (modoAutenticado) {
    const user = await usuarioActual();
    if (user) {
      const ficha = await estudianteAutenticado();
      redirect(ficha ? destino : "/estudiante/vincular");
    }
  } else {
    const ficha = await estudianteSesionActual();
    if (ficha) redirect(destino);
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
        <h2 style={{ fontSize: 17 }}>Ingresá a tu portal</h2>
        {modoAutenticado ? (
          <>
            <p className="muted" style={{ margin: "4px 0 16px", fontSize: 13 }}>
              Con tu cuenta de Google o correo. Después te pediremos tu carnet para asociar tus datos.
            </p>
            {error && <p className="error-caja">No se pudo completar el ingreso. Intentá nuevamente.</p>}
            <FormularioIngresar next={destino} />
          </>
        ) : (
          <>
            <p className="muted" style={{ margin: "4px 0 16px", fontSize: 13 }}>
              Ingresá tu carnet (CI) para entrar a tu clase: verás el enlace de la reunión virtual y
              podrás marcar tu asistencia.
            </p>
            <FormularioCarnet />
          </>
        )}
        <p className="muted" style={{ marginTop: 16, fontSize: 12.5 }}>
          ¿Todavía no figurás en la base? <a href="/acceso">Registrate acá</a>
        </p>
      </div>

      <p className="muted" style={{ fontSize: 12.5 }}>
        ¿Sos el docente? <a href="/ingresar">Acceso del administrador</a>
      </p>
    </div>
  );
}
