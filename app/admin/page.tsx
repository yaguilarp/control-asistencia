import { tablero, indicadoresHoy } from "@/lib/datos";

export const dynamic = "force-dynamic";

export default async function Tablero() {
  const t = await tablero();
  const ind = await indicadoresHoy();
  return (
    <>
      <h1>Panel principal</h1>
      <p className="muted">Indicadores consolidados del sistema</p>

      <div className="kpis">
        <div className="kpi"><div className="valor">{t.totales.estudiantes}</div><div className="etiqueta">Estudiantes activos</div></div>
        <div className="kpi"><div className="valor">{t.totales.grupos}</div><div className="etiqueta">Grupos activos</div></div>
        <div className="kpi"><div className="valor">{t.totales.promedioGeneral}%</div><div className="etiqueta">Asistencia promedio</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--ok)" }}>{t.totales.habilitados}</div><div className="etiqueta">Habilitados (≥80%)</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--err)" }}>{t.totales.noHabilitados}</div><div className="etiqueta">No habilitados</div></div>
      </div>

      {/* Indicadores de hoy por grupo */}
      {ind.grupos.filter(g => g.total > 0).map(g => (
        <div className="card" key={g.id} style={{ marginTop: 16 }}>
          <h2 style={{ margin: 0 }}>
            {g.nombre} — Indicadores de hoy{" "}
            <span className="muted" style={{ fontSize: 12.5, fontWeight: 400 }}>({ind.fecha})</span>
            {g.sesion && <span className="chip info" style={{ marginLeft: 8 }}>Clase N.º {String(g.sesion.numero).padStart(2, "0")} · {g.sesion.estado}</span>}
          </h2>
          {g.sesion ? (
            <div className="kpis" style={{ marginTop: 10 }}>
              <div className="kpi"><div className="valor" style={{ color: "var(--ok)" }}>{g.asistentes}</div><div className="etiqueta">Estudiantes asistentes</div></div>
              <div className="kpi"><div className="valor" style={{ color: "var(--err)" }}>{g.ausentes}</div><div className="etiqueta">Estudiantes ausentes</div></div>
              <div className="kpi"><div className="valor">{g.pct}%</div><div className="etiqueta">% asistencia</div></div>
            </div>
          ) : (
            <p className="vacio" style={{ marginTop: 8 }}>Sin clase programada para hoy.</p>
          )}
        </div>
      ))}

      <div className="grid2">
        <div className="card">
          <h2>⛔ Estudiantes con más inasistencias</h2>
          <table className="tabla">
            <thead><tr><th>Estudiante</th><th>Faltas</th><th>%</th></tr></thead>
            <tbody>
              {t.topInasistencias.length
                ? t.topInasistencias.map(r => (
                    <tr key={r.cedula}><td>{r.nombre} <span className="muted">{r.cedula}</span></td><td><b style={{ color: "var(--err)" }}>{r.faltas}</b></td><td>{r.porcentaje}%</td></tr>
                  ))
                : <tr><td colSpan={3} className="vacio">Sin datos.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2>🏆 Mejores porcentajes de asistencia</h2>
          <table className="tabla">
            <thead><tr><th>Estudiante</th><th>%</th></tr></thead>
            <tbody>
              {t.mejores.length
                ? t.mejores.map(r => (
                    <tr key={r.cedula}><td>{r.nombre} <span className="muted">{r.cedula}</span></td><td><b style={{ color: "var(--ok)" }}>{r.porcentaje}%</b></td></tr>
                  ))
                : <tr><td colSpan={2} className="vacio">Sin datos.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
