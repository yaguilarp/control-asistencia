"use client";

import { useActionState } from "react";
import { accionImportarEstudiantes } from "@/lib/acciones";

type R = {
  error?: string; hojas?: string[];
  gruposCreados?: number; gruposExistentes?: number;
  estudiantesCreados?: number; estudiantesActualizados?: number;
  filasOmitidas?: number; errores?: string[];
};

export default function FormularioImportar() {
  const [r, accion, pendiente] = useActionState<R, FormData>(accionImportarEstudiantes, {});

  return (
    <>
      <form action={accion}>
        <label>Archivo Excel (.xlsx) — una hoja por grupo
          <input name="archivo" type="file" accept=".xlsx,.xlsm,.xls" required />
        </label>
        <button className="btn primary" style={{ marginTop: 12 }} type="submit" disabled={pendiente}>
          {pendiente ? "Importando…" : "⬆ Importar lista oficial"}
        </button>
      </form>

      {r.error && <p className="error-caja" style={{ marginTop: 10 }}>{r.error}</p>}

      {r.estudiantesCreados !== undefined && (
        <div className="exito-caja" style={{ marginTop: 12, lineHeight: 1.8 }}>
          ✅ Importación completada{r.hojas?.length ? <> — hojas leídas: <b>{r.hojas.join(", ")}</b></> : null}
          <table className="tabla" style={{ marginTop: 8 }}>
            <tbody>
              <tr><td>Grupos creados</td><td><b>{r.gruposCreados}</b></td></tr>
              <tr><td>Grupos ya existentes (reutilizados)</td><td><b>{r.gruposExistentes}</b></td></tr>
              <tr><td>Estudiantes creados</td><td><b>{r.estudiantesCreados}</b></td></tr>
              <tr><td>Estudiantes actualizados con la lista oficial</td><td><b>{r.estudiantesActualizados}</b></td></tr>
              <tr><td>Filas omitidas (sin CI o sin nombre)</td><td><b>{r.filasOmitidas}</b></td></tr>
            </tbody>
          </table>
          {r.errores && r.errores.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary className="muted" style={{ cursor: "pointer" }}>⚠️ {r.errores.length} error(es)</summary>
              <ul style={{ paddingLeft: 18, fontSize: 12.5 }}>
                {r.errores.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
