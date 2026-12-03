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
 * Perfil del estudiante. Ficha de la lista oficial (Excel): solo celular y
 * correo editables. Autoregistro: datos personales editables (nunca CI,
 * carrera ni grupo).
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
      <form action={accion}>
        <label>N.º de cédula (CI)
          <input value={p.cedula} disabled />
        </label>
        {!esExcel && (
          <>
            <label>Nombres
              <input name="nombres" defaultValue={p.nombres} required />
            </label>
            <div className="fila-campos">
              <label>Apellido paterno
                <input name="apellidoPaterno" defaultValue={p.paterno} />
              </label>
              <label>Apellido materno
                <input name="apellidoMaterno" defaultValue={p.materno ?? ""} />
              </label>
            </div>
          </>
        )}
        {esExcel && (
          <label>Apellidos y nombres (lista oficial)
            <input value={[p.paterno, p.materno, p.nombres].filter(Boolean).join(" ")} disabled />
          </label>
        )}
        <div className="fila-campos">
          <label>Carrera
            <input value={p.carrera || "—"} disabled />
          </label>
          <label>Grupo
            <input value={p.grupo} disabled />
          </label>
        </div>
        <div className="fila-campos">
          <label>📱 Celular
            <input name="telefono" defaultValue={p.telefono ?? ""} inputMode="tel" placeholder="Ej: 73444878" />
          </label>
          <label>✉️ Correo
            <input name="correo" defaultValue={p.correo ?? ""} type="email" placeholder="tucorreo@gmail.com" />
          </label>
        </div>
        <button className="btn primary" style={{ marginTop: 12 }} type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar cambios"}
        </button>
        {r.error && <p className="error-caja" style={{ marginTop: 10 }}>{r.error}</p>}
        {r.mensaje && <p className="exito-caja" style={{ marginTop: 10 }}>{r.mensaje}</p>}
      </form>
    </>
  );
}
