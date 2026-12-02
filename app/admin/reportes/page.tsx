import { listarGrupos, reporteGrupo, historialEstudiante, simulacion } from "@/lib/datos";
import Grafica from "./Grafica";
import SelectorGrupo from "./SelectorGrupo";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function PaginaReportes({
  searchParams,
}: { searchParams: Promise<{ grupoId?: string; estudianteId?: string }> }) {
  const { grupoId: gp, estudianteId: ep } = await searchParams;
  const grupos = await listarGrupos();
  if (!grupos.length) {
    return <div className="card vacio">Sin grupos. Crea uno en la pestaña Grupos.</div>;
  }
  const grupoId = Number(gp) || grupos[0].id;
  const r = await reporteGrupo(grupoId);
  if ("error" in r) return <div className="card vacio">{r.error}</div>;

  const estudianteId = Number(ep) || null;
  const hSin = estudianteId ? await historialEstudiante(estudianteId) : null;
  const h = hSin && !("error" in hSin) ? hSin : null;
  const sim = estudianteId ? await simulacion(estudianteId) : null;

  return (
    <>
      <h1>📈 Reportes</h1>
      <div className="card accion-linea">
        <label style={{ margin: 0 }}>Grupo</label>
        <SelectorGrupo grupos={grupos.map(g => ({ id: g.id, nombre: g.nombre, codigo: g.codigo }))} valor={grupoId} />
        <div style={{ flex: 1 }} />
        <a className="btn primary" href={`/api/reportes/${grupoId}/csv`}>⬇ Exportar CSV</a>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="valor">{r.resumen.totalSesiones}</div><div className="etiqueta">Sesiones cerradas</div></div>
        <div className="kpi"><div className="valor">{r.resumen.promedio}%</div><div className="etiqueta">Asistencia promedio</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--ok)" }}>{r.resumen.habilitados}</div><div className="etiqueta">Habilitados (≥80%)</div></div>
        <div className="kpi"><div className="valor" style={{ color: "var(--err)" }}>{r.resumen.enRiesgo}</div><div className="etiqueta">En riesgo (&lt;80%)</div></div>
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
                    <td><div className="pct"><div className="bar"><div className={`fill ${e.porcentaje >= 80 ? "ok" : "warn"}`} style={{ width: Math.min(e.porcentaje, 100) }} /></div><span>{e.porcentaje}%</span></div></td>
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
                  <td>{new Date(f.fecha).toLocaleString("es")}</td>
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
