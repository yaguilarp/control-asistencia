import { redirect } from "next/navigation";
import { supabaseServer as sb } from "@/lib/supabase";
import { autenticacionSistema, estudianteSesionActual, nombreCompleto } from "@/lib/datos";
import CheckinClient from "@/components/CheckinClient";

export const dynamic = "force-dynamic";

export default async function PaginaCheckin({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;

  // Modo autenticado (1): exige cuenta vinculada. Modo sin auth (0): usa la
  // cookie de carnet si hay sesión abierta; si no, el formulario pedirá la cédula.
  const modoAuth = await autenticacionSistema();
  const ficha = await estudianteSesionActual();
  if (modoAuth && !ficha) redirect(`/estudiante/ingresar?next=${encodeURIComponent(`/s/${codigo}`)}`);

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

  const grupo = (s.grupo as unknown as { nombre: string })?.nombre ?? "";
  const ahora = Date.now();
  const dentroVentana = s.estado === "Abierta" && ahora >= new Date(s.inicio).getTime() && (!s.cierre_previsto || ahora <= new Date(s.cierre_previsto).getTime());

  if (s.estado === "Programada" || ahora < new Date(s.inicio).getTime()) {
    return (
      <div className="contenedor">
        <div className="card centro">
          <h1>⏰ Clase aún no iniciada</h1>
          <p className="muted">Comienza el {new Date(s.inicio).toLocaleString("es")} — el registro se habilitará dentro del tiempo programado.</p>
        </div>
      </div>
    );
  }
  if (s.estado !== "Abierta" || ahora > new Date(s.cierre_previsto ?? s.inicio).getTime()) {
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
        {s.cierre_previsto && (
          <p className="muted">⏱ La ventana de registro cierra a las {new Date(s.cierre_previsto).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</p>
        )}
      </div>
      <CheckinClient modo="sesion" codigo={s.codigo} grupo={grupo} numero={s.numero} tema={s.tema} inicio={s.inicio} abierto={dentroVentana} autenticado={ficha ? { nombre: nombreCompleto(ficha) } : undefined} />
    </div>
  );
}
