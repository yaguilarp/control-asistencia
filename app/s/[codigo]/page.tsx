import { supabaseServer as sb } from "@/lib/supabase";
import { estudianteSesionActual, nombreCompleto, politica, sincronizarSesiones } from "@/lib/datos";
import { fechaHoraLocal, horaLocal } from "@/lib/tiempo";
import CheckinClient from "@/components/CheckinClient";

export const dynamic = "force-dynamic";

export default async function PaginaCheckin({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado

  // Con sesión de carnet abierta el estudiante va identificado; si no, el
  // formulario pedirá su cédula.
  const ficha = await estudianteSesionActual();

  const { data: s } = await sb.from("sesion_clase").select("*, grupo:grupo_id(nombre)").eq("codigo", codigo.toUpperCase()).maybeSingle();

  if (!s) {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>😕</h1>
          <p className="error-caja">Sesión no encontrada. Verifica el código QR.</p>
          <p className="muted">Comunícate con tu docente o vuelve a escanear el QR proyectado.</p>
        </div>
      </div>
    );
  }

  const { anticipacion, zona } = await politica();
  const ahora = Date.now();
  const inicioMs = new Date(s.inicio).getTime();
  const cierreMs = s.cierre_previsto ? new Date(s.cierre_previsto).getTime() : Infinity;
  // Ventana de registro: desde N minutos antes de la hora programada hasta el cierre
  const dentroVentana = (s.estado === "Abierta" || s.estado === "Programada") && ahora >= inicioMs - anticipacion * 60000 && ahora <= cierreMs;
  const grupo = (s.grupo as unknown as { nombre: string })?.nombre ?? "";

  if (ahora < inicioMs - anticipacion * 60000) {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>⏰ Clase aún no iniciada</h1>
          <p className="muted">Comienza el {fechaHoraLocal(s.inicio, zona)} — el registro se habilita {anticipacion} minutos antes.</p>
        </div>
      </div>
    );
  }
  if (s.estado !== "Abierta" && s.estado !== "Programada") {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>⛔ Clase finalizada</h1>
          <p className="error-caja">El tiempo programado para la clase ya finalizó. No es posible registrar asistencia.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="contenedor">
      <div className="card centro">
        <h1>📋 Registro de asistencia</h1>
        <p><b>{grupo}</b></p>
        <p className="chip codigo">{s.codigo}</p>
        {new Date(s.inicio).getTime() > ahora && (
          <p className="muted" style={{ fontWeight: 700 }}>
            ⏱ La clase comienza a las {horaLocal(s.inicio, zona)} — el registro ya está habilitado
          </p>
        )}
        {s.cierre_previsto && (
          <p className="muted">⏱ La ventana de registro cierra a las {horaLocal(s.cierre_previsto, zona)}</p>
        )}
      </div>
      <CheckinClient modo="sesion" codigo={s.codigo} grupo={grupo} numero={s.numero} tema={s.tema} inicio={s.inicio} abierto={dentroVentana} zona={zona} autenticado={ficha ? { nombre: nombreCompleto(ficha) } : undefined} />
    </div>
  );
}
