import { redirect } from "next/navigation";
import { autenticacionSistema, estudianteAutenticado, estudianteSesionActual, panelDe, registrarIngresoComoAsistencia, usuarioActual, type Estudiante } from "@/lib/datos";
import BotonMarcarAuth from "./BotonMarcarAuth";
import FormularioPerfil from "./FormularioPerfil";

export const dynamic = "force-dynamic";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtHora = (iso: string) => new Date(iso).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

export default async function PortalEstudiante() {
  const modoAuth = await autenticacionSistema();
  let ficha: Estudiante | null;
  if (modoAuth) {
    const user = await usuarioActual();
    if (!user) redirect("/estudiante/ingresar");
    ficha = await estudianteAutenticado();
    if (!ficha) redirect("/estudiante/vincular");
  } else {
    ficha = await estudianteSesionActual();
    if (!ficha) redirect("/estudiante/ingresar");
  }

  // Si el ingreso ocurre dentro del horario de una clase programada, la
  // autenticación se registra como asistencia (una sola vez por sesión).
  await registrarIngresoComoAsistencia(ficha);

  const panel = await panelDe(ficha.id);
  const { datos, historial, simulacion, hoy, calendario } = panel as unknown as {
    datos: { nombre: string; cedula: string; grupo: string; grupoId: number | null; token: string };
    historial: { asistencias: number; inasistencias: number; totalSesiones: number; porcentaje: number; elegible: boolean; sesiones: { id: number; fecha: string; tema: string | null; estado: string; porcentajeAcumulado: number }[] };
    simulacion: { mensaje: string };
    hoy: { registrada: boolean; estado: string | null; horaRegistro: string | null; sesionAbierta: boolean; cerrada: boolean; codigo: string | null; tema: string | null; inicio: string | null; fin: string | null; enlaceVirtual: string | null };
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
            {modoAuth
              ? ficha.origen === "Excel" ? "📥 Lista oficial" : "✏️ Autoregistro"
              : "🔓 Acceso por carnet"}
          </span>
          <span style={{ display: "flex", gap: 8 }}>
            {!modoAuth && <a className="btn small" href="/estudiante/ingresar">Cambiar carnet</a>}
            <a className="btn ghost small" href="/estudiante/salir">Salir</a>
          </span>
        </div>
        <h1 style={{ marginTop: 8 }}>Bienvenido(a) {datos.nombre}</h1>
        <p className="muted" style={{ margin: "2px 0 0" }}>
          al grupo <b>{datos.grupo}</b>
          {ficha.carrera ? <> · carrera <b>{ficha.carrera}</b></> : null}
          {modoAuth ? <> · {ficha.correo}</> : null}
        </p>

        {hoy.registrada ? (
          <div className="hoy ok">✔️ Tu asistencia a la clase de hoy ya se registró <span className="chip ok">{hoy.estado === "Tardanza" ? "Tardanza" : "Presente"}</span></div>
        ) : hoy.sesionAbierta ? (
          <div className="hoy activa">
            📱 La clase está abierta — el registro está disponible
            <BotonMarcarAuth codigo={hoy.codigo ?? ""} />
          </div>
        ) : hoy.cerrada ? (
          <div className="hoy cerrada">⛔ El tiempo programado para la clase de hoy ya finalizó</div>
        ) : hoy.inicio ? (
          <div className="hoy neutra">⏰ La clase de hoy comienza a las {fmtHora(hoy.inicio)}</div>
        ) : (
          <div className="hoy neutra">Hoy no hay clase programada</div>
        )}

        {hoy.inicio && hoy.enlaceVirtual && !hoy.registrada && (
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
        {hoy.inicio && hoy.enlaceVirtual && hoy.registrada && (
          <a className="muted" href={hoy.enlaceVirtual} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, fontSize: 12.5 }}>
            🎥 Enlace de la clase virtual
          </a>
        )}

        <div className="progreso" style={{ marginTop: 20 }}>
          <div className={`fill ${historial.elegible ? "ok" : ""}`} style={{ width: Math.min(pct, 100) }} />
          <div className="marcador" />
        </div>
        <div className="progreso-leyenda"><span>0%</span><span>Umbral examen: 80%</span><span>100%</span></div>
        <div className="resumen-chips">
          <span className="chip">Asistencia: <b>{pct}%</b></span>
          <span className="chip">Clases: <b>{historial.asistencias}/{calendario.clasesRealizadas}</b></span>
          <span className={historial.elegible ? "chip ok" : "chip err"}>Estado: <b>{historial.elegible ? "Habilitado" : "No habilitado"}</b></span>
        </div>
        <p className="muted" style={{ marginTop: 6 }}>💡 {simulacion.mensaje}</p>
      </div>

      <div className="card">
        <h2>👤 Mi perfil</h2>
        <FormularioPerfil
          origen={ficha.origen}
          cedula={ficha.cedula}
          nombres={ficha.nombres}
          paterno={ficha.apellido_paterno}
          materno={ficha.apellido_materno}
          carrera={ficha.carrera}
          grupo={datos.grupo}
          telefono={ficha.telefono}
          correo={ficha.correo}
        />
      </div>

      <div className="card centro">
        <h2>📅 Calendario del curso</h2>
        <div className="cal-meses">
          {Object.keys(meses).sort().map(k => {
            const anio = +k.slice(0, 4), mes = +k.slice(5, 7) - 1;
            const dias = meses[k];
            const offset = (new Date(anio, mes, 1).getDay() + 6) % 7;
            return (
              <div key={k} className="cal-mes">
                <h3>{MESES[mes]} {anio}</h3>
                <div className="cal-grid">
                  {["L", "M", "X", "J", "V", "S", "D"].map(l => <span key={l} className="cal-lab">{l}</span>)}
                  {Array.from({ length: offset }, (_, i) => <span key={`v${i}`} />)}
                  {dias.map(d => {
                    const clases = ["cal-dia"];
                    if (d.finDe) clases.push("e-fin");
                    if (d.fuera) clases.push("e-fuera");
                    if (d.estado) clases.push("e-" + d.estado.toLowerCase());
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
.resumen-chips b{margin-left:4px}`}</style>
        <p className="muted" style={{ marginTop: 10, fontSize: 11.5 }}>
          Clases de lunes a viernes del {fmtFecha(calendario.inicio)} al {fmtFecha(calendario.fin)} ·
          {" "}★ 1er examen: {fmtFecha(calendario.examen1)} · 2da evaluación: {fmtFecha(calendario.examen2)}
        </p>
      </div>

      <div className="card">
        <h2>📚 Historial de sesiones</h2>
        {historial.sesiones.length === 0 ? (
          <p className="vacio">Sin sesiones cerradas todavía.</p>
        ) : (
          <table className="tabla">
            <thead><tr><th>Sesión</th><th>Tema</th><th>Estado</th><th>% acum.</th></tr></thead>
            <tbody>
              {historial.sesiones.map(f => (
                <tr key={f.id}>
                  <td>{fmtFecha(f.fecha)}</td>
                  <td>{f.tema || "—"}</td>
                  <td>{f.estado === "P" ? <span className="chip ok">P</span> : <span className="chip err">A</span>}</td>
                  <td><b>{f.porcentajeAcumulado}%</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>
          <b>P</b> Presente · <b>A</b> Ausente · El porcentaje se acumula tras cada sesión cerrada.
        </p>
      </div>
    </div>
  );
}
