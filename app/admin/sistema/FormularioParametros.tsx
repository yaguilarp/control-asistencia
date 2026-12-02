"use client";

import { useActionState } from "react";
import { accionGuardarParametros } from "@/lib/acciones";

export default function FormularioParametros({ params }: { params: { clave: string; valor: string; descripcion: string | null }[] }) {
  const [estado, accion, pendiente] = useActionState(accionGuardarParametros, { ok: false });
  return (
    <form action={accion}>
      {params.map(p => (
        <label key={p.clave} title={p.descripcion || ""}>
          {p.clave}
          <input name={p.clave} defaultValue={p.valor} className="param-input" />
        </label>
      ))}
      <p className="muted" style={{ margin: "8px 0 0" }}>Umbral y margen: números · Fechas: aaaa-mm-dd</p>
      <button className="btn primary" style={{ marginTop: 12 }} type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar parámetros"}
      </button>
      {estado?.ok && <p className="exito-caja" style={{ marginTop: 10 }}>✔ Parámetros guardados</p>}
    </form>
  );
}
