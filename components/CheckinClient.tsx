"use client";

import { useActionState } from "react";
import { accionRegistrarAsistencia, accionRegistrarAsistenciaAuth } from "@/lib/acciones";
import { fechaHoraLocal, horaLocal, ZONA_INSTITUTO } from "@/lib/tiempo";

type Resultado = {
  error?: string;
  estudiante?: string;
  grupo?: string;
  sesion?: string;
  estado?: string;
  hora?: string;
  asistenciasAcumuladas?: number;
  porcentaje?: number;
  elegibleExamen?: boolean;
};

export default function CheckinClient({
  modo, codigo, grupo, numero, tema, inicio, abierto, proxima, autenticado, zona = ZONA_INSTITUTO,
}: {
  modo: "sesion" | "grupo";
  codigo: string;
  grupo: string;
  numero?: number;
  tema?: string | null;
  inicio?: string;
  abierto: boolean;
  proxima?: string | null;
  autenticado?: { nombre: string };
  zona?: string;
}) {
  const [resultado, accion, pendiente] = useActionState<Resultado, FormData>(
    autenticado ? accionRegistrarAsistenciaAuth : accionRegistrarAsistencia, {});
  const pct = typeof resultado.porcentaje === "number" ? Math.min(resultado.porcentaje, 100) : 0;
  const elegible = !!resultado.elegibleExamen;

  return (
    <>
      {proxima && (
        <div className="card centro" style={{ border: "2px solid var(--primario)" }}>
          <p style={{ margin: 0, fontWeight: 700 }}>📅 Próxima clase programada</p>
          <p style={{ margin: "6px 0 0" }}>{proxima}</p>
          <p className="muted" style={{ margin: "6px 0 0" }}>El registro se habilitará automáticamente a esa fecha y hora.</p>
        </div>
      )}

      <div className="card">
        <h2 className="centro">Registra tu asistencia</h2>
        <p className="muted centro">
          {grupo}{numero ? ` · Clase N.º ${String(numero).padStart(2, "0")}` : ""}
          {tema ? ` · ${tema}` : ""}
          {inicio ? ` · ${fechaHoraLocal(inicio, zona)}` : ""}
        </p>
        <form action={accion}>
          <input type="hidden" name={modo === "grupo" ? "codigoGrupo" : "codigo"} value={codigo} />
          {autenticado ? (
            <p className="centro" style={{ margin: "10px 0" }}>
              👤 Conectado como <b>{autenticado.nombre}</b>
            </p>
          ) : (
            <>
              <label>Tu cédula</label>
              <input name="cedula" placeholder="Ej: 40212345678" required autoFocus />
            </>
          )}
          <button className="btn" style={{ marginTop: 10 }} type="submit" disabled={pendiente}>
            {pendiente ? "Registrando…" : autenticado ? "✅ Registrar mi asistencia" : "✅ Registrar con cédula"}
          </button>
        </form>
        {!autenticado && (
          <p className="muted" style={{ marginTop: 12, fontSize: 12.5 }}>
            ℹ️ Al registrar tu asistencia, el grupo se te asignará automáticamente si aún no tienes uno.
            Si aún no tienes cuenta, <a href="/acceso">regístrate aquí</a>.
          </p>
        )}
        {autenticado && !abierto && (
          <p className="muted centro" style={{ marginTop: 12 }}>
            El registro está habilitado únicamente dentro del tiempo programado por tu docente.
          </p>
        )}
      </div>

      {resultado.error && (
        <div className="card">
          <p className="error-caja">{resultado.error}</p>
          {resultado.error.includes("Tu sesión expiró") && (
            <p className="muted"><a href="/estudiante/ingresar">Volver a ingresar →</a></p>
          )}
          {!autenticado && resultado.error.includes("registrado con esa cédula") && (
            <p className="muted"><a href="/acceso">Regístrate aquí →</a></p>
          )}
        </div>
      )}

      {resultado.estudiante && resultado.porcentaje !== undefined && (
        <div className="card centro" style={{ border: "2px solid var(--ok)" }}>
          <div style={{ fontSize: 50 }}>✅</div>
          <h1 style={{ fontSize: 20 }}>¡Asistencia registrada!</h1>
          <p className="muted">
            <b>{resultado.estudiante}</b> · {grupo} · {resultado.sesion}<br />
            {resultado.hora ? horaLocal(resultado.hora, zona) : ""} · Asistencia acumulada: <b>{resultado.asistenciasAcumuladas}</b>
          </p>
          <p><span className="chip ok">{resultado.estado === "Tardanza" ? "Tardanza" : "Presente"}</span></p>
          <div className="progreso">
            <div className={`fill ${elegible ? "ok" : ""}`} style={{ width: pct }} />
            <div className="marcador" />
          </div>
          <div className="progreso-leyenda"><span>0%</span><span>Umbral examen: 80%</span><span>100%</span></div>
          <p style={{ marginTop: 14 }}>
            {elegible
              ? <>Llevas <b>{resultado.porcentaje}%</b> — <span className="chip ok">🎓 Habilitado para el examen final</span></>
              : <>Llevas <b>{resultado.porcentaje}%</b> — necesitas <b>80%</b> para habilitarte al examen final</>}
          </p>
          {autenticado && <a className="btn ghost" href="/estudiante">Ir a mi portal →</a>}
        </div>
      )}
    </>
  );
}
