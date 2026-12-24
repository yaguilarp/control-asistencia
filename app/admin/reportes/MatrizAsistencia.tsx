"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { accionCambiarAsistencia } from "@/lib/acciones";

export type SesionMatriz = { id: number; numero: number; etiqueta: string; abierta: boolean; semanaN: number };
export type EstudianteMatriz = {
  id: number; cedula: string; nombre: string; celdas: string[];
  pctSemana: (number | null)[]; pctTotal: number;
};

/** Recalcula los % semanales y total de un estudiante tras editar una celda. */
function recalcular(e: EstudianteMatriz, sesiones: SesionMatriz[], semanas: number): EstudianteMatriz {
  const pctSemana = Array.from({ length: semanas }, (_, w) => {
    const idx = sesiones.map((s, i) => ({ s, i })).filter(x => x.s.semanaN === w + 1).map(x => x.i);
    const p = idx.filter(i => e.celdas[i] === "P").length;
    return idx.length ? Math.round((p * 100) / idx.length) : 0;
  });
  const presentes = e.celdas.filter(c => c === "P").length;
  return { ...e, pctSemana, pctTotal: sesiones.length ? Math.round((presentes * 100) / sesiones.length) : 0 };
}

/**
 * Matriz de asistencia diaria editable: buscador por CI/apellidos/nombres,
 * primeras 3 columnas fijas al desplazar horizontalmente y edición de cada
 * celda con clic (alterna P/F, guardado inmediato en la base).
 */
export default function MatrizAsistencia({
  grupoId, sesiones, semanas, estudiantes,
}: {
  grupoId: number;
  sesiones: SesionMatriz[];
  semanas: number;
  estudiantes: EstudianteMatriz[];
}) {
  const [datos, setDatos] = useState<EstudianteMatriz[]>(estudiantes);
  const [q, setQ] = useState("");
  const [aviso, setAviso] = useState<{ texto: string; tipo: string } | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  // Pantalla completa para la matriz (útil en proyector o pantalla compartida).
  const contRef = useRef<HTMLDivElement>(null);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);

  useEffect(() => {
    const cambio = () => setPantallaCompleta(document.fullscreenElement === contRef.current);
    document.addEventListener("fullscreenchange", cambio);
    return () => document.removeEventListener("fullscreenchange", cambio);
  }, []);

  async function alternarPantallaCompleta() {
    try {
      if (document.fullscreenElement === contRef.current) await document.exitFullscreen();
      else await contRef.current?.requestFullscreen();
    } catch { /* el navegador puede rechazarlo según permisos */ }
  }

  const busq = q.trim().toLowerCase();
  const filtradas = useMemo(
    () => (busq ? datos.filter(d => d.cedula.includes(busq) || d.nombre.toLowerCase().includes(busq)) : datos),
    [datos, busq],
  );

  // Modelo de columnas: los días con su % SEM intercalado al cerrar cada semana.
  const columnas = useMemo(() => {
    const cols: ({ tipo: "dia"; s: SesionMatriz; idx: number } | { tipo: "sem"; n: number })[] = [];
    let semActual = 1;
    sesiones.forEach((s, idx) => {
      if (s.semanaN !== semActual) {
        cols.push({ tipo: "sem", n: semActual }); // % de la semana que concluye
        semActual = s.semanaN;
      }
      cols.push({ tipo: "dia", s, idx });
    });
    cols.push({ tipo: "sem", n: semanas });
    return cols;
  }, [sesiones, semanas]);

  function avisoTemporal(texto: string, tipo: string) {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 4500);
  }

  async function alternar(est: EstudianteMatriz, idx: number) {
    const s = sesiones[idx];
    const nuevo = est.celdas[idx] === "P" ? "F" : "P";
    const key = `${s.id}:${est.id}`;
    const antes = est;
    setGuardando(key);
    // Actualización optimista con % recalculados
    setDatos(prev => prev.map(d => d.id === est.id ? recalcular({ ...d, celdas: d.celdas.map((c, i) => (i === idx ? nuevo : c)) }, sesiones, semanas) : d));
    const r = await accionCambiarAsistencia(s.id, est.id, nuevo === "P");
    setGuardando(null);
    if (!r || "error" in r) {
      avisoTemporal("No se pudo guardar: " + String(r && "error" in r ? r.error : "error inesperado"), "err");
      setDatos(prev => prev.map(d => d.id === est.id ? antes : d)); // revertir
    }
  }

  return (
    <div ref={contRef} className={"matriz-full" + (pantallaCompleta ? " pantalla-completa" : "")}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="🔍 Buscar por CI, apellidos o nombres…"
          value={q}
          onChange={e => setQ(e.target.value)}
          style={{ maxWidth: 340 }}
        />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {filtradas.length} de {datos.length} estudiantes · clic en una celda para alternar P/F
        </span>
        <div style={{ flex: 1 }} />
        {guardando && <span className="muted"><span className="spinner" /> Guardando…</span>}
        {aviso && (
          <span style={{ color: aviso.tipo === "err" ? "var(--err)" : "var(--texto)", fontWeight: 600, fontSize: 12.5 }}>{aviso.texto}</span>
        )}
        <button className="btn" onClick={alternarPantallaCompleta} title="Pantalla completa">
          {pantallaCompleta ? "✕ Salir de pantalla completa" : "⛶ Pantalla completa"}
        </button>
      </div>
      {filtradas.length === 0 ? (
        <p className="vacio">{datos.length === 0 ? "Sin estudiantes activos en este grupo." : "Sin coincidencias para la búsqueda."}</p>
      ) : (
        /* El scroll horizontal vive en este contenedor: position:sticky de las
           primeras 3 columnas se calcula respecto a él y funciona al desplazar. */
        <div className="matriz-scroll" style={{ overflowX: "auto", overflowY: "auto", marginTop: 6, maxHeight: pantallaCompleta ? "calc(100vh - 150px)" : undefined }}>
          <table className="tabla matriz matriz-edit">
            <thead>
              <tr>
                <th>N°</th><th>C.I.</th><th style={{ textAlign: "left" }}>APELLIDOS Y NOMBRES</th>
                {columnas.map((c, ci) =>
                  c.tipo === "dia"
                    ? <th key={`d${c.s.id}`}>{c.s.etiqueta}{c.s.abierta ? " •" : ""}</th>
                    : <th key={`sem${c.n}-${ci}`}>% SEM {c.n}</th>,
                )}
                <th>% TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.map((e, i) => (
                <tr key={e.id}>
                  <td className="muted">{i + 1}</td>
                  <td>{e.cedula}</td>
                  <td className="nombre">{e.nombre}</td>
                  {columnas.map((c, ci) => {
                    if (c.tipo === "sem")
                      return <td key={`sem${c.n}-${ci}`} className="celda-sem">{e.pctSemana[c.n - 1] ?? 0}%</td>;
                    const v = e.celdas[c.idx];
                    const cls = v === "F" ? "celda-f" : v === "P" ? "celda-p" : "celda-x";
                    const key = `${c.s.id}:${e.id}`;
                    return (
                      <td
                        key={c.s.id}
                        className={`${cls} celda-edit`}
                        title="Clic para alternar P/F"
                        onClick={() => alternar(e, c.idx)}
                        style={{ cursor: "pointer", opacity: guardando === key ? 0.55 : 1 }}
                      >
                        {v}
                      </td>
                    );
                  })}
                  <td className="celda-total">{e.pctTotal}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <style>{`
        .matriz-edit{border-collapse:separate!important}
        .matriz-edit th:nth-child(1), .matriz-edit td:nth-child(1){position:sticky;left:0;z-index:2;min-width:44px;max-width:44px}
        .matriz-edit th:nth-child(2), .matriz-edit td:nth-child(2){position:sticky;left:44px;z-index:2;min-width:86px;max-width:86px}
        .matriz-edit th:nth-child(3), .matriz-edit td:nth-child(3){position:sticky;left:130px;z-index:2;min-width:190px;max-width:190px}
        .matriz-edit thead th:nth-child(-n+3){z-index:4}
        .matriz-edit td:nth-child(1){background:#fff}
        .matriz-edit td:nth-child(2){background:#fff;white-space:nowrap}
        .matriz-edit td:nth-child(3){background:#fff;text-align:left;white-space:normal}
        .matriz-edit thead th:nth-child(2){white-space:nowrap}
        .matriz-edit td.celda-edit{border-left:1px solid #e2e8f0}
        .matriz-edit td.celda-edit:hover{outline:2px solid var(--primario);outline-offset:-2px}
        .matriz-full:fullscreen{background:#fff;padding:14px 18px;overflow:auto}
        .matriz-full:fullscreen .matriz-scroll{max-height:calc(100vh - 120px)}
      `}</style>
      </div>
  );
}
