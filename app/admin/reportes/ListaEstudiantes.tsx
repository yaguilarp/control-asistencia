"use client";

import { useMemo, useState } from "react";

export type FilaEstudiante = {
  id: number; cedula: string; nombre: string; carrera: string | null;
  telefono: string | null; correo: string | null;
  porcentaje: number; asistencias: number; totalSesiones: number;
};

/** Grilla de estudiantes del grupo con búsqueda por CI, apellidos o nombres. */
export default function ListaEstudiantes({ filas }: { filas: FilaEstudiante[] }) {
  const [q, setQ] = useState("");
  const busq = q.trim().toLowerCase();
  const filtradas = useMemo(
    () => (busq ? filas.filter(f => f.cedula.includes(busq) || f.nombre.toLowerCase().includes(busq)) : filas),
    [filas, busq],
  );

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="🔍 Buscar por CI, apellidos o nombres…"
          value={q}
          onChange={e => setQ(e.target.value)}
          style={{ maxWidth: 340 }}
        />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {filtradas.length} de {filas.length} estudiantes
        </span>
      </div>
      {filtradas.length === 0 ? (
        <p className="vacio">{filas.length === 0 ? "Sin estudiantes activos en este grupo." : "Sin coincidencias para la búsqueda."}</p>
      ) : (
        <table className="tabla">
          <thead><tr><th>N°</th><th>CI</th><th style={{ textAlign: "left" }}>Apellidos y Nombres</th><th>Carrera</th><th>Nro. Celular</th><th>Email</th><th>% Asistencia</th></tr></thead>
          <tbody>
            {filtradas.map((f, i) => (
              <tr key={f.id}>
                <td className="muted">{i + 1}</td>
                <td>{f.cedula}</td>
                <td style={{ textAlign: "left" }}><b>{f.nombre}</b></td>
                <td>{f.carrera || "—"}</td>
                <td>{f.telefono || "—"}</td>
                <td style={{ fontSize: 12.5 }}>{f.correo || "—"}</td>
                <td>
                  <div className="pct">
                    <div className="bar"><div className={`fill ${f.porcentaje >= 80 ? "ok" : "warn"}`} style={{ width: `${Math.min(f.porcentaje, 100)}%` }} /></div>
                    <span>{f.porcentaje}%</span>
                  </div>
                  <div className="muted">{f.asistencias} de {f.totalSesiones} sesiones</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
