"use client";

import { useActionState } from "react";
import { accionRegistrarEstudiante } from "@/lib/acciones";

export default function FormularioRegistro() {
  const [estado, accion, pendiente] = useActionState(accionRegistrarEstudiante, {});
  return (
    <>
      <form action={accion} className="rejilla">
        {/* Fila 1: CI · Nombre(s) · Apellido paterno */}
        <div>
          <label>Cédula de identidad <span className="obligatorio">*</span></label>
          <input name="cedula" placeholder="40212345678" required autoFocus inputMode="numeric" />
        </div>
        <div>
          <label>Nombre(s) <span className="obligatorio">*</span></label>
          <input name="nombres" required />
        </div>
        <div>
          <label>Apellido paterno</label>
          <input name="apellidoPaterno" />
        </div>
        {/* Fila 2: Apellido materno · N.º de celular · E-mail */}
        <div>
          <label>Apellido materno <span className="obligatorio">*</span></label>
          <input name="apellidoMaterno" required />
        </div>
        <div>
          <label>N.º de celular</label>
          <input name="telefono" placeholder="70000000" inputMode="tel" />
        </div>
        <div>
          <label>E-mail</label>
          <input name="correo" type="email" placeholder="correo@ejemplo.com" />
        </div>
        <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
          <button className="btn primary" type="submit" style={{ width: "auto", padding: "10px 22px" }} disabled={pendiente}>
            {pendiente ? "Registrando…" : "Registrar mis datos →"}
          </button>
          <span className="muted" style={{ marginLeft: 10 }}><span className="obligatorio">*</span> obligatorios</span>
        </div>
      </form>
      {estado?.error && <p className="error-caja" style={{ marginTop: 12 }}>{estado.error}</p>}
      {estado?.mensaje && (
        <div className="exito-caja" style={{ marginTop: 12 }}>
          ✅ {estado.mensaje}
          <p className="muted" style={{ margin: "6px 0 0" }}>
            Ahora ingresá desde <a href="/ingresar">el formulario de autenticación</a> con tu cédula{" "}
            <b>{estado.usuario}</b> (o creando tu cuenta, según la configuración del sistema).
          </p>
        </div>
      )}
    </>
  );
}
