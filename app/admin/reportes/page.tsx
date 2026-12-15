import { listarGrupos, reporteGrupo, historialEstudiante, simulacion, matrizAsistencia, parametros, politica } from "@/lib/datos";
import { fechaHoraLocal } from "@/lib/tiempo";
import SelectorGrupo from "./SelectorGrupo";
import ResumenEstudiantes from "./ResumenEstudiantes";
import MatrizAsistencia from "./MatrizAsistencia";
import InformeSemanal from "./InformeSemanal";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function PaginaReportes({
  searchParams,
}: { searchParams: Promise<{ grupoId?: string; estudianteId?: string; vista?: string }> }) {
  const { grupoId: gp, estudianteId: ep, vista: vistaParam } = await searchParams;
  const vista = vistaParam === "resumen" || vistaParam === "informe" ? vistaParam : "tabla";
  // Semanas transcurridas del periodo (para el informe semanal descargable).
  const pol = await politica();
  const maxSemanas = Math.max(1, Math.min(60, Math.ceil((Math.floor((Date.now() - new Date(pol.periodoInicio + "T00:00:00Z").getTime()) / 86400000) + 1) / 7)));
  const grupos = await listarGrupos();
  if (!grupos.length) {
    return <div className="card vacio">Sin grupos. Crea uno en la pestaña Grupos.</div>;
  }
  const { zona_horaria } = await parametros();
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

  return (
    <>
      <h1>📈 Reportes</h1>

      {/* Sub-opciones */}
      <div className="accion-linea" style={{ gap: 8, marginBottom: 12 }}>
        <Link className={`btn ${vista === "tabla" ? "primary" : ""}`} href={`/admin/reportes?vista=tabla&grupoId=${grupoId}`}>
          📋 Control de Asistencia — Tabla
        </Link>
        <Link className={`btn ${vista === "resumen" ? "primary" : ""}`} href={`/admin/reportes?vista=resumen&grupoId=${grupoId}`}>
          📄 Resumen de asistencia — Lista
        </Link>
        <Link className={`btn ${vista === "informe" ? "primary" : ""}`} href={`/admin/reportes?vista=informe&grupoId=${grupoId}`}>
          📑 Informe Control Asistencia
        </Link>
      </div>

      {/* Formulario de selección de grupo (el informe semanal es global: no usa grupo) */}
      {vista !== "informe" && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--muted)", marginBottom: 4 }}>Grupo</div>
          <SelectorGrupo grupos={grupos.map(g => ({ id: g.id, nombre: g.nombre, codigo: g.codigo }))} valor={grupoId} vista={vista} />
          {vista === "tabla" && (
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <a className="btn primary" href={`/api/reportes/${grupoId}/excel`}>⬇ Exportar a Excel</a>
            </div>
          )}
        </div>
      )}

      {vista === "informe" ? (
        <div className="card">
          <h2>📑 Informe Control Asistencia</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            Genera el informe de actividades semanales del docente (cabecera institucional, cumplimiento
            por grupo, registro de asistencia P/F por estudiante y observaciones) en formato
            <b> Word</b> o <b>JSON</b>, con los datos de todos los grupos. Elige una semana del periodo
            o un rango de fechas personalizado.
          </p>
          <InformeSemanal maxSemanas={maxSemanas} />
        </div>
      ) : vista === "tabla" ? (
        <>
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>🗓 Avance de asistencia diaria — {mGrupo.nombre}</h2>
              <span className="muted" style={{ fontSize: 12 }}>
                <span className="chip ok">P</span> presente · <span className="chip err">F</span> falta · «–» pendiente (clase abierta) · <b>clic en la celda</b> para editar
              </span>
            </div>
            {mSesiones.length === 0 || mEstudiantes.length === 0 ? (
              <p className="vacio">Todavía no hay clases ni estudiantes que mostrar para este grupo.</p>
            ) : (
              <div style={{ marginTop: 10 }}>
                <MatrizAsistencia
                  grupoId={grupoId}
                  sesiones={mSesiones}
                  semanas={mSemanas.length}
                  estudiantes={mEstudiantes}
                />
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card">
          <h2>📄 Resumen de asistencia — {mGrupo.nombre}</h2>
          <ResumenEstudiantes filas={r.estudiantes.map(e => ({
            id: e.id, cedula: e.cedula, nombre: e.nombre, telefono: e.telefono ?? null,
            correo: e.correo ?? null, porcentaje: e.porcentaje, totalSesiones: e.totalSesiones, elegible: e.elegible,
          }))} grupoId={grupoId} />
        </div>
      )}

      {vista === "resumen" && h && sim && (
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
            <Link className="btn ghost" style={{ marginLeft: 8 }} href={`/admin/reportes?vista=resumen&grupoId=${grupoId}`}>Cerrar historial</Link>
          </div>
        </div>
      )}

    </>
  );
}
