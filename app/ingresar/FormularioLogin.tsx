"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/lib/acciones";

export default function FormularioLogin() {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, {});
  return (
    <form action={accion}>
      <label>Contraseña del administrador</label>
      <input name="password" type="password" autoFocus required />
      <button className="btn primary" style={{ width: "100%", marginTop: 16 }} type="submit" disabled={pendiente}>
        {pendiente ? "Ingresando…" : "Ingresar"}
      </button>
      {estado?.error && <p className="error-caja" style={{ marginTop: 12 }}>{estado.error}</p>}
    </form>
  );
}
