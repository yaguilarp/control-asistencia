"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type FilaResumen = {
  id: number; cedula: string; nombre: string; telefono: string | null; correo: string | null;
  porcentaje: number; totalSesiones: number; elegible: boolean;
};

/** Grilla del resumen de asistencia con búsqueda por CI, apellidos o nombres. */
export default function ResumenEstudiantes({ filas, grupoId }: { filas: FilaResumen[]; grupoId: number }) {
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
        <table className="tabla lista-resumen">
          <thead>
            <tr><th>N°</th><th>CI</th><th style={{ textAlign: "left" }}>Apellidos y Nombres</th><th>Nro. Celular</th><th>Email</th><th>% Asistencia Total</th><th>Examen Final</th></tr>
          </thead>
          <tbody>
            {filtradas.map((e, i) => (
              <tr key={e.id}>
                <td className="muted">{i + 1}</td>
                <td>{e.cedula}</td>
                <td style={{ textAlign: "left" }}>
                  <Link className="link-nombre-resumen" href={`/admin/reportes?vista=resumen&grupoId=${grupoId}&estudianteId=${e.id}`}>{e.nombre}</Link>
                </td>
                <td>{e.telefono || "—"}</td>
                <td style={{ fontSize: 12.5 }}>{e.correo || "—"}</td>
                <td>{e.porcentaje}%</td>
                <td>{e.totalSesiones === 0 ? <span className="chip">Sin sesiones</span> : e.elegible ? <span className="chip ok">✓ Habilitado</span> : <span className="chip err">✗ No habilitado</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <style>{`
        .lista-resumen tbody tr:nth-child(even){background:#f8fafc}
        .lista-resumen tbody td{padding:6px 8px}
        .lista-resumen a.link-nombre-resumen{color:inherit;text-decoration:none}
        .lista-resumen a.link-nombre-resumen:hover{text-decoration:underline}
      `}</style>
    </>
  );
}
