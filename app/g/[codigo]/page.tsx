import { redirect } from "next/navigation";
import { supabaseServer as sb } from "@/lib/supabase";
import { autenticacionSistema, estudianteSesionActual, nombreCompleto } from "@/lib/datos";
import CheckinClient from "@/components/CheckinClient";

export const dynamic = "force-dynamic";

export default async function PaginaQrGrupo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;

  // Modo autenticado (1): exige cuenta vinculada. Modo sin auth (0): usa la
  // cookie de carnet si hay sesión abierta; si no, el formulario pedirá la cédula.
  const modoAuth = await autenticacionSistema();
  const ficha = await estudianteSesionActual();
  if (modoAuth && !ficha) redirect(`/estudiante/ingresar?next=${encodeURIComponent(`/g/${codigo}`)}`);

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

  const { data: abierta } = await sb.from("sesion_clase").select("*").eq("grupo_id", grupo.id).eq("estado", "Abierta")
    .order("inicio", { ascending: false }).maybeSingle();
  const { data: proximaData } = await sb.from("sesion_clase").select("numero, tema, inicio").eq("grupo_id", grupo.id).eq("estado", "Programada")
    .order("inicio").limit(1).maybeSingle();
  const proxima = proximaData
    ? `Clase N.º ${String(proximaData.numero).padStart(2, "0")}${proximaData.tema ? " · " + proximaData.tema : ""} — ${new Date(proximaData.inicio).toLocaleString("es", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
    : null;

  if (!abierta) {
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
            <p className="muted" style={{ margin: "6px 0 0" }}>El registro se habilitará automáticamente a esa fecha y hora.</p>
          </div>
        )}
      </div>
    );
  }

  const ahora = Date.now();
  const dentroVentana = ahora >= new Date(abierta.inicio).getTime() && (!abierta.cierre_previsto || ahora <= new Date(abierta.cierre_previsto).getTime());

  return (
    <div className="contenedor">
      {!dentroVentana && (
        <div className="card centro">
          <h1>⏰ Fuera del tiempo programado</h1>
          <p className="error-caja">
            {ahora < new Date(abierta.inicio).getTime()
              ? `La clase comienza a las ${new Date(abierta.inicio).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}. El registro se habilita dentro del tiempo programado.`
              : "El tiempo programado para la clase ya finalizó. No es posible registrar asistencia."}
          </p>
        </div>
      )}
      <CheckinClient
        modo="grupo"
        codigo={grupo.codigo}
        grupo={grupo.nombre}
        numero={abierta.numero}
        tema={abierta.tema}
        inicio={abierta.inicio}
        abierto={dentroVentana}
        proxima={null}
        autenticado={ficha ? { nombre: nombreCompleto(ficha) } : undefined}
      />
    </div>
  );
}
