"use client";

import { useState } from "react";

/** Descarga del JSON del informe: por semana del periodo o por rango de fechas. */
export default function InformeSemanal({ maxSemanas }: { maxSemanas: number }) {
  const [modo, setModo] = useState<"semana" | "rango">("semana");
  const [semana, setSemana] = useState(maxSemanas);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const listo = modo === "semana" || (desde && hasta && desde <= hasta);
  const qs = listo
    ? modo === "semana"
      ? `semana=${semana}`
      : `desde=${desde}&hasta=${hasta}`
    : "";

  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10, flexWrap: "wrap", fontSize: 12.5 }}>
      <span style={{ fontWeight: 600, color: "var(--muted)" }}>📄 Informe semanal:</span>
      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <input type="radio" name="modo-informe" checked={modo === "semana"} onChange={() => setModo("semana")} /> Semana N.º
        <select value={semana} onChange={e => setSemana(Number(e.target.value))} disabled={modo !== "semana"} style={{ maxWidth: 90 }}>
          {Array.from({ length: maxSemanas }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <input type="radio" name="modo-informe" checked={modo === "rango"} onChange={() => setModo("rango")} /> Rango:
        <input type="date" value={desde} onChange={e => { setDesde(e.target.value); setModo("rango"); }} disabled={modo !== "rango"} />
        a
        <input type="date" value={hasta} onChange={e => { setHasta(e.target.value); setModo("rango"); }} disabled={modo !== "rango"} />
      </label>
      {listo && (
        <>
          <a className="btn" href={`/api/reportes/informe-semanal?${qs}&formato=docx`}>⬇ Descargar Word</a>
          <a className="btn" href={`/api/reportes/informe-semanal?${qs}&formato=json`}>⬇ Descargar JSON</a>
        </>
      )}
    </div>
  );
}
