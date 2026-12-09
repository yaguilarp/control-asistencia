import { listarGrupos, reporteGrupo, historialEstudiante, simulacion, matrizAsistencia, parametros } from "@/lib/datos";
import { fechaHoraLocal } from "@/lib/tiempo";
import Grafica from "./Grafica";
import SelectorGrupo from "./SelectorGrupo";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function PaginaReportes({
  searchParams,
}: { searchParams: Promise<{ grupoId?: string; estudianteId?: string }> }) {
  const { grupoId: gp, estudianteId: ep } = await searchParams;
  const grupos = await listarGrupos();
  const { zona_horaria } = await parametros();
  if (!grupos.length) {
    return <div className="card vacio">Sin grupos. Crea uno en la pestaña Grupos.</div>;
  }
  const grupoId = Number(gp) || grupos[0].id;
  const r = await reporteGrupo(grupoId);
  if ("error" in r) return <div className="card vacio">{r.error}</div>;
  const m = await matrizAsistencia(grupoId);
  if ("error" in m) return <div className="card vacio">{m.error}</div>;

  const estudianteId = Number(ep) || null;
  const hSin = estudianteId ? await historialEstudiante(estudianteId) : null;
  const h = hSin && !("error" in hSin) ? hSin : null;
  const sim = estudianteId ? await simulacion(estudianteId) : null;

  const { sesiones: mSesiones, semanas: mSemanas, grupo: mGrupo, estudiantes: mEstudiantes } = m;
  type SesionMatriz = (typeof mSesiones)[number];
  // Celdas de la matriz con sus separadores % SEM (igual que en el Excel)
  const celdasMatriz = (
    celda: (s: SesionMatriz, idx: number) => React.ReactNode,
    sem: (n: number) => React.ReactNode,
  ) => {
    const nodos: React.ReactNode[] = [];
    let semActual = 1;
    mSesiones.forEach((s, idx) => {
      // El % de la semana anterior cierra antes de la primera clase de la nueva semana
      if (s.semanaN !== semActual) {
        nodos.push(sem(s.semanaN - 1));
        semActual = s.semanaN;
      }
      nodos.push(celda(s, idx));
    });
    nodos.push(sem(mSemanas.length));
    return nodos;
  };

  return (
    <>
      <h1>📈 Reportes</h1>
      <div className="card accion-linea">
        <label style={{ margin: 0 }}>Grupo</label>
        <SelectorGrupo grupos={grupos.map(g => ({ id: g.id, nombre: g.nombre, codigo: g.codigo }))} valor={grupoId} />
        <div style={{ flex: 1 }} />
        <a className="btn" href={`/api/reportes/${grupoId}/csv`}>⬇ Exportar CSV</a>
        <a className="btn primary" href={`/api/reportes/${grupoId}/excel`}>⬇ Exportar a Excel</a>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="valor">{r.resumen.totalSesiones}</div><div className="etiqueta">Sesiones cerradas</div></div>
        <div className="kpi"><div className="valor">{r.resumen.promedio}%</div><div className="etiqueta">Asistencia promedio</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--ok)" }}>{r.resumen.habilitados}</div><div className="etiqueta">Habilitados (≥80%)</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--err)" }}>{r.resumen.enRiesgo}</div><div className="etiqueta">En riesgo (&lt;80%)</div></div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>🗓 Avance de asistencia diaria — {mGrupo.nombre}</h2>
          <span className="muted" style={{ fontSize: 12 }}>
            <span className="chip ok">P</span> presente · <span className="chip err">F</span> falta · «–» pendiente (clase abierta)
          </span>
        </div>
        {mSesiones.length === 0 || mEstudiantes.length === 0 ? (
          <p className="vacio">Todavía no hay clases ni estudiantes que mostrar para este grupo.</p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 10 }}>
            <table className="tabla matriz">
              <thead>
                <tr>
                  <th>N°</th><th>C.I.</th><th style={{ textAlign: "left" }}>APELLIDOS Y NOMBRES</th>
                  {celdasMatriz(
                    s => <th key={`c${s.id}`}>{s.etiqueta}{s.abierta ? " •" : ""}</th>,
                    n => <th key={`s${n}`} style={{ background: "#1d4ed8" }}>% SEM {n}</th>,
                  )}
                  <th>% TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {mEstudiantes.map((e, i) => (
                  <tr key={e.id}>
                    <td className="muted">{i + 1}</td>
                    <td>{e.cedula}</td>
                    <td className="nombre">{e.nombre}</td>
                    {celdasMatriz(
                      (s, idx) => {
                        const v = e.celdas[idx];
                        const cls = v === "F" ? "celda-f" : v === "P" ? "celda-p" : "celda-x";
                        return <td key={`${s.id}-${e.id}`} className={cls}>{v}</td>;
                      },
                      n => <td key={`${n}-${e.id}`} className="celda-sem">{e.pctSemana[n - 1] ?? 0}%</td>,
                    )}
                    <td className="celda-total">{e.pctTotal}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>% de asistencia por sesión</h2>
          <Grafica etiquetas={r.sesiones.map(s => `N.º ${String(r.sesiones.indexOf(s) + 1).padStart(2, "0")}`)}
            valores={r.sesiones.map(s => s.porcentaje)} />
        </div>
        <div className="card">
          <h2>Estudiantes — asistencia acumulada</h2>
          {r.estudiantes.length === 0 ? <p className="vacio">Sin estudiantes activos.</p> : (
            <table className="tabla">
              <thead><tr><th>Estudiante</th><th>% Asistencia</th><th>Examen final</th></tr></thead>
              <tbody>
                {r.estudiantes.map(e => (
                  <tr key={e.id}>
                    <td><Link href={`/admin/reportes?grupoId=${grupoId}&estudianteId=${e.id}`}><b>{e.nombre}</b></Link>
                      <div className="muted">{e.cedula} · {e.asistencias}/{e.totalSesiones} · {e.inasistencias} falta(s)</div></td>
                    <td><div className="pct"><div className="bar"><div className={`fill ${e.porcentaje >= 80 ? "ok" : "warn"}`} style={{ width: `${Math.min(e.porcentaje, 100)}%` }} /></div><span>{e.porcentaje}%</span></div></td>
                    <td>{e.totalSesiones === 0 ? <span className="chip">Sin sesiones</span> : e.elegible ? <span className="chip ok">✓ Habilitado</span> : <span className="chip err">✗ No habilitado</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {h && sim && (
        <div className="card" style={{ marginTop: 16 }}>
          <h2>📚 Historial — {h.nombre} <span className="chip codigo">{h.cedula}</span></h2>
          <p className="muted">{h.grupo} · <b>{h.porcentaje}%</b> ({h.asistencias}/{h.totalSesiones}) ·
            {" "}{h.totalSesiones === 0 ? <span className="chip">Sin sesiones</span>
              : h.elegible ? <span className="chip ok">🎓 Habilitado</span> : <span className="chip err">✗ No habilitado</span>}
          </p>
          <p style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 12px" }}>💡 {sim.mensaje}</p>
          <table className="tabla">
            <thead><tr><th>Sesión</th><th>Tema</th><th>Estado</th><th>% acumulado</th></tr></thead>
            <tbody>
              {h.sesiones.map(f => (
                <tr key={f.id}>
                  <td>{fechaHoraLocal(f.fecha, zona_horaria || "America/La_Paz")}</td>
                  <td>{f.tema || "—"}</td>
                  <td>{f.estado === "P" ? <span className="chip ok">Presente</span> : <span className="chip err">Ausente</span>}</td>
                  <td><b>{f.porcentajeAcumulado}%</b></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 12 }}>
            <a className="btn" href={`/api/reportes/estudiante/${estudianteId}/csv`}>⬇ CSV del historial</a>
            <Link className="btn ghost" style={{ marginLeft: 8 }} href={`/admin/reportes?grupoId=${grupoId}`}>Cerrar historial</Link>
          </div>
        </div>
      )}

    </>
  );
}
