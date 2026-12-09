import { redirect } from "next/navigation";
import { estudianteSesionActual, panelDe, parametros, politica, registrarIngresoComoAsistencia } from "@/lib/datos";
import BotonMarcarAuth from "./BotonMarcarAuth";
import BotonRefrescar from "./BotonRefrescar";

export const dynamic = "force-dynamic";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es", { day: "2-digit", month: "2-digit", year: "numeric" });
/** Formatea una fecha pura YYYY-MM-DD sin pasar por Date (evita desfase UTC). */
const fmtFechaPura = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export default async function PortalEstudiante() {
  const ficha = await estudianteSesionActual();
  if (!ficha) redirect("/ingresar");

  // Si el ingreso ocurre dentro del horario de una clase programada, la
  // autenticación se registra como asistencia (una sola vez por sesión).
  await registrarIngresoComoAsistencia(ficha);

  const panel = await panelDe(ficha.id);
  const { anticipacion } = await politica();
  const { zona_horaria } = await parametros();
  const zona = zona_horaria || "America/La_Paz";
  // Las horas se muestran en la zona del instituto, no en la del servidor
  // (Vercel ejecuta en UTC y desfazaría las horas visibles).
  const fmtHoraInst = (iso: string) => new Date(iso).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", timeZone: zona });
  const { datos, historial, simulacion, hoy, calendario, proxima } = panel as unknown as {
    datos: { nombre: string; cedula: string; grupo: string; grupoId: number | null; token: string };
    historial: { asistencias: number; inasistencias: number; totalSesiones: number; porcentaje: number; elegible: boolean; sesiones: { id: number; fecha: string; tema: string | null; estado: string; porcentajeAcumulado: number }[] };
    simulacion: { mensaje: string };
    hoy: { registrada: boolean; estado: string | null; horaRegistro: string | null; sesionAbierta: boolean; cerrada: boolean; codigo: string | null; tema: string | null; inicio: string | null; fin: string | null; enlaceVirtual: string | null };
    proxima: { numero: number; tema: string | null; inicio: string; enlaceVirtual: string | null } | null;
    calendario: { inicio: string; fin: string; examen1: string; examen2: string; clasesRealizadas: number; dias: { fecha: string; pasado: boolean; esHoy: boolean; finDe: boolean; fuera: boolean; examen: string | null; estado: string | null }[] };
  };

  const pct = historial.porcentaje;
  const meses: Record<string, typeof calendario.dias> = {};
  for (const d of calendario.dias) { const k = d.fecha.slice(0, 7); (meses[k] ??= []).push(d); }

  return (
    <div className="contenedor" style={{ maxWidth: 760 }}>
      <div className="card centro">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span className="chip info">
            {ficha.origen === "Excel" ? "📥 Lista oficial" : "✏️ Autoregistro"}
          </span>
          <span style={{ display: "flex", gap: 8 }}>
            <a className="btn small" href="/estudiante/datos">Actualizar datos</a>
            <a className="btn ghost small" href="/estudiante/salir">Cerrar sesión</a>
          </span>
        </div>
        <h1 style={{ marginTop: 8 }}>Bienvenido(a) {datos.nombre}</h1>
        <p className="muted" style={{ margin: "2px 0 0" }}>
          al grupo <b>{datos.grupo}</b>
          {ficha.carrera ? <> · carrera <b>{ficha.carrera}</b></> : null}
        </p>

        {hoy.registrada ? (
          <div className="hoy ok">
            {hoy.cerrada ? (
              <>✔️ Tu asistencia a la clase de hoy ya se registró <span className="chip ok">{hoy.estado === "Tardanza" ? "Tardanza" : "Presente"}</span></>
            ) : (
              <>✔️ Estás presente en la clase programada de hoy{hoy.inicio ? <> · comienza a las {fmtHoraInst(hoy.inicio)}</> : null} <span className="chip ok">{hoy.estado === "Tardanza" ? "Tardanza" : "Presente"}</span></>
            )}
            <BotonRefrescar />
          </div>
        ) : hoy.sesionAbierta ? (
          <div className="hoy activa">
            📱 La clase está abierta — el registro está disponible
            <BotonMarcarAuth codigo={hoy.codigo ?? ""} />
            <BotonRefrescar />
          </div>
        ) : hoy.cerrada ? (
          <div className="hoy cerrada">⛔ El tiempo programado para la clase de hoy ya finalizó</div>
        ) : hoy.inicio ? (
          <div className="hoy neutra">⏰ La clase de hoy comienza a las {fmtHoraInst(hoy.inicio)}</div>
        ) : (
          <div className="hoy neutra">Hoy no hay clase programada</div>
        )}

        {hoy.enlaceVirtual && !hoy.cerrada && hoy.sesionAbierta && !hoy.registrada && (
          <a
            className="btn primary"
            href={hoy.enlaceVirtual}
            target="_blank"
            rel="noreferrer"
            style={{ display: "inline-flex", marginTop: 10 }}
          >
            🎥 Unirse a la clase virtual
          </a>
        )}
        {hoy.enlaceVirtual && !hoy.cerrada && !(hoy.sesionAbierta && !hoy.registrada) && (
          <a className="muted" href={hoy.enlaceVirtual} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, fontSize: 12.5 }}>
            🎥 Enlace de la clase virtual
          </a>
        )}

        <div className="progreso" style={{ marginTop: 20 }}>
          <div className={`fill ${historial.elegible ? "ok" : ""}`} style={{ width: `${Math.min(pct, 100)}%` }} />
          <div className="marcador" />
          <span
            className="pct-en-barra"
            style={{ left: `${Math.min(Math.max(pct, 8), 92)}%` }}
          >
            {Math.round(pct)}%
          </span>
        </div>
        <div className="progreso-leyenda"><span>0%</span><span>Umbral examen: 80%</span><span>100%</span></div>
        <div className="resumen-chips">
          <span className="chip">Asistencia: <b>{Math.round(pct)}%</b></span>
          <span className="chip">Clases: <b>{historial.asistencias}/{calendario.clasesRealizadas}</b></span>
        </div>
      </div>

      {proxima && (
        <div className="card centro" style={{ border: "2px solid var(--primario)" }}>
          <p style={{ margin: 0, fontWeight: 700 }}>📅 Próxima clase programada</p>
          <p style={{ margin: "6px 0 0" }}>
            Clase N.º {String(proxima.numero).padStart(2, "0")}{proxima.tema ? ` · ${proxima.tema}` : ""} —{" "}
            {new Date(proxima.inicio).toLocaleString("es", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: zona })}
          </p>
          {proxima.enlaceVirtual && (
            <p style={{ margin: "6px 0 0" }}>
              <a href={proxima.enlaceVirtual} target="_blank" rel="noreferrer">🎥 Enlace de la clase virtual</a>
            </p>
          )}
          <p className="muted" style={{ margin: "6px 0 0" }}>El registro se habilita automáticamente {anticipacion} minutos antes de la hora programada.</p>
        </div>
      )}

      <div className="card centro">
        <h2>📅 Calendario del curso</h2>
        <div className="cal-meses">
          {Object.keys(meses).sort().map(k => {
            const mes = +k.slice(5, 7) - 1;
            const dias = meses[k];
            // El periodo puede comenzar a mitad de mes: alinear la grilla con
            // el primer día mostrado (no con el día 1 del mes calendario).
            const [py, pm, pd] = dias[0].fecha.split("-").map(Number);
            const offset = (new Date(Date.UTC(py, pm - 1, pd)).getUTCDay() + 6) % 7;
            return (
              <div key={k} className="cal-mes">
                <h3>{MESES[mes]} {k.slice(0, 4)}</h3>
                <div className="cal-grid">
                  {["L", "M", "X", "J", "V", "S", "D"].map(l => <span key={l} className="cal-lab">{l}</span>)}
                  {Array.from({ length: offset }, (_, i) => <span key={`v${i}`} />)}
                  {dias.map(d => {
                    const clases = ["cal-dia"];
                    if (d.finDe) clases.push("e-fin");
                    if (d.fuera) clases.push("e-fuera");
                    // Resaltar asistencias y faltas del estudiante
                    if (d.estado === "Presente") clases.push("e-p");
                    else if (d.estado === "Ausente") clases.push("e-a");
                    if (d.examen) clases.push("e-examen");
                    if (d.esHoy) clases.push("e-hoy"); else if (!d.pasado) clases.push("e-futuro");
                    const titulo = d.fuera ? "fuera del periodo" : d.finDe ? "fin de semana"
                      : (d.examen ? d.examen + " — " : "") + (d.estado ? (d.estado === "Presente" ? "Presente" : "Ausente") : "sin registro");
                    return (
                      <span key={d.fecha} className={clases.join(" ")} title={titulo}>
                        {+d.fecha.slice(8, 10)}{d.examen ? "★" : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="leyenda">
          <span className="cal-dia e-p">P</span> Presente
          <span className="cal-dia e-a">A</span> Ausente
          <span className="cal-dia e-examen">★</span> Examen
          <span className="cal-dia e-fin">S</span> Fin de semana
          <span className="cal-dia e-hoy"> </span> Hoy
        </div>

        <style>{`.resumen-chips{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px;font-size:13px}
.resumen-chips b{margin-left:4px}
.pct-en-barra{position:absolute;top:50%;transform:translate(-50%,-50%);background:#0f172a;color:#fff;
  font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap;pointer-events:none}`}</style>
        <p style={{ marginTop: 10, fontSize: 12, fontWeight: 600, color: "var(--err)" }}>
          ★ 1ra Evaluación: {fmtFechaPura(calendario.examen1)} · 2da evaluación: {fmtFechaPura(calendario.examen2)}
        </p>
      </div>
    </div>
  );
}
