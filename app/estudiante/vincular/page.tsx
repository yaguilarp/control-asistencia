import { redirect } from "next/navigation";
import { estudianteAutenticado, usuarioActual } from "@/lib/datos";
import FormularioVincular from "./FormularioVincular";

export const dynamic = "force-dynamic";

export default async function PaginaVincular() {
  const user = await usuarioActual();
  if (!user) redirect("/estudiante/ingresar");
  const ficha = await estudianteAutenticado();
  if (ficha) redirect("/estudiante");

  return (
    <div className="centrado">
      <div className="tarjeta-login" style={{ maxWidth: 470 }}>
        <h1>🔗 Asociá tus datos</h1>
        <p className="muted" style={{ marginTop: -6, fontSize: 13 }}>
          Ingresaste como <b>{user.email}</b>. Ahora ingresá tu <b>carnet (CI)</b>: si está en la base de
          datos, te mostraremos tu ficha para asociar la cuenta y completar tu información.
        </p>
        <FormularioVincular />
        <p className="muted" style={{ marginTop: 14, fontSize: 12.5 }}>
          ¿Tu carnet no figura? <a href="/acceso">Registrate aquí</a> o contactá a tu docente ·{" "}
          <a href="/estudiante/salir">Salir</a>
        </p>
      </div>
    </div>
  );
}
