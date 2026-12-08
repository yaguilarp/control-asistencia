"use client";

import { useActionState } from "react";
import { accionActualizarPerfil } from "@/lib/acciones";

type Props = {
  origen: string;
  cedula: string;
  nombres: string;
  paterno: string;
  materno: string | null;
  carrera: string | null;
  grupo: string;
  telefono: string | null;
  correo: string | null;
};

/**
 * Actualización de datos del estudiante, en rejilla de 3 columnas:
 *  Fila 1: CI · Nombres (o Apellidos y nombres si viene de la lista oficial) · Apellido paterno
 *  Fila 2: Apellido materno · Carrera · Grupo
 *  Fila 3: Celular · E-mail
 * Ficha de la lista oficial (Excel): solo celular y correo editables.
 * Autoregistro: datos personales editables (nunca CI, carrera ni grupo).
 */
export default function FormularioPerfil(p: Props) {
  const [r, accion, pendiente] = useActionState<{ error?: string; mensaje?: string }, FormData>(accionActualizarPerfil, {});
  const esExcel = p.origen === "Excel";

  return (
    <>
      <p className="muted" style={{ fontSize: 12.5, marginTop: -4 }}>
        {esExcel
          ? "📥 Tu ficha proviene de la lista oficial del curso: solo puedes actualizar tu celular y tu correo."
          : "✏️ Completa tus datos personales. Cuando la lista oficial incorpore tu CI, quedarán bloqueados salvo celular y correo."}
      </p>
      <form action={accion} className="rejilla">
        <div>
          <label>N.º de cédula (CI)</label>
          <input value={p.cedula} disabled />
        </div>
        {esExcel ? (
          <div style={{ gridColumn: "span 2" }}>
            <label>Apellidos y nombres (lista oficial)</label>
            <input value={[p.paterno, p.materno, p.nombres].filter(Boolean).join(" ")} disabled />
          </div>
        ) : (
          <>
            <div>
              <label>Nombres <span className="obligatorio">*</span></label>
              <input name="nombres" defaultValue={p.nombres} required />
            </div>
            <div>
              <label>Apellido paterno</label>
              <input name="apellidoPaterno" defaultValue={p.paterno} />
            </div>
          </>
        )}
        {!esExcel && (
          <div>
            <label>Apellido materno</label>
            <input name="apellidoMaterno" defaultValue={p.materno ?? ""} />
          </div>
        )}
        <div>
          <label>Carrera</label>
          <input value={p.carrera || "—"} disabled />
        </div>
        <div>
          <label>Grupo</label>
          <input value={p.grupo} disabled />
        </div>
        <div>
          <label>📱 N.º de celular</label>
          <input name="telefono" defaultValue={p.telefono ?? ""} inputMode="tel" placeholder="Ej: 73444878" />
        </div>
        <div>
          <label>✉️ E-mail</label>
          <input name="correo" defaultValue={p.correo ?? ""} type="email" placeholder="tucorreo@gmail.com" />
        </div>
        <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
          <button className="btn primary" type="submit" style={{ width: "auto", padding: "10px 22px" }} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar cambios"}
          </button>
          {r.error && <p className="error-caja" style={{ marginTop: 10 }}>{r.error}</p>}
          {r.mensaje && <p className="exito-caja" style={{ marginTop: 10 }}>{r.mensaje}</p>}
        </div>
      </form>
    </>
  );
}
