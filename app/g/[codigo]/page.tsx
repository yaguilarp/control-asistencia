import { supabaseServer as sb } from "@/lib/supabase";
import { estudianteSesionActual, nombreCompleto, parametros, sesionVigente, politica } from "@/lib/datos";
import { fechaHoraLocal, horaLocal } from "@/lib/tiempo";
import CheckinClient from "@/components/CheckinClient";

export const dynamic = "force-dynamic";

export default async function PaginaQrGrupo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;

  // Con sesión de carnet abierta el estudiante va identificado; si no, el
  // formulario pedirá su cédula.
  const ficha = await estudianteSesionActual();

  const { data: grupo } = await sb.from("grupo").select("*").eq("codigo", codigo.toUpperCase()).maybeSingle();

  if (!grupo) {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>😕</h1>
          <p className="error-caja">Grupo no encontrado. Verifica el código QR.</p>
        </div>
      </div>
    );
  }

  const { anticipacion, zona } = await politica();
  const ahora = Date.now();

  // Sesión vigente: Abierta del docente o Programada dentro de la ventana
  // (desde N minutos antes de la hora programada hasta el cierre).
  const vigente = await sesionVigente(grupo.id);

  // Próxima clase programada (para informar cuando no hay registro abierto)
  const { data: proximaData } = await sb.from("sesion_clase").select("numero, tema, inicio").eq("grupo_id", grupo.id).eq("estado", "Programada")
    .order("inicio").limit(1).maybeSingle();
  const proxima = proximaData
    ? `Clase N.º ${String(proximaData.numero).padStart(2, "0")}${proximaData.tema ? " · " + proximaData.tema : ""} — ${new Date(proximaData.inicio).toLocaleString("es", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: zona })}`
    : null;

  if (!vigente) {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>📋 {grupo.nombre}</h1>
          <p className="chip codigo">{grupo.codigo}</p>
        </div>
        <div className="card centro">
          <h1>⏰ Sin clase abierta</h1>
          <p className="muted">No hay una sesión de clase abierta en este momento.</p>
        </div>
        {proxima && (
          <div className="card centro" style={{ border: "2px solid var(--primario)" }}>
            <p style={{ margin: 0, fontWeight: 700 }}>📅 Próxima clase programada</p>
            <p style={{ margin: "6px 0 0" }}>{proxima}</p>
            <p className="muted" style={{ margin: "6px 0 0" }}>El registro se habilita automáticamente {anticipacion} minutos antes de la hora programada.</p>
          </div>
        )}
      </div>
    );
  }

  const dentroVentana = true; // sesionVigente solo devuelve sesiones dentro de la ventana

  return (
    <div className="contenedor">
      {new Date(vigente.inicio).getTime() > ahora && (
        <div className="card centro" style={{ border: "2px solid var(--primario)", marginTop: 0 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>
            ⏱ La clase comienza a las {horaLocal(vigente.inicio, zona)}
          </p>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            El registro está habilitado {anticipacion} minutos antes de la hora programada.
          </p>
        </div>
      )}
      <CheckinClient
        modo="grupo"
        codigo={grupo.codigo}
        grupo={grupo.nombre}
        numero={vigente.numero}
        tema={vigente.tema}
        inicio={vigente.inicio}
        abierto={dentroVentana}
        proxima={null}
        zona={zona}
        autenticado={ficha ? { nombre: nombreCompleto(ficha) } : undefined}
      />
    </div>
  );
}
