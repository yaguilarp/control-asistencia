"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { accionCerrarSesion } from "@/lib/acciones";
import { fechaHoraLocal, horaLocal, ZONA_INSTITUTO } from "@/lib/tiempo";

type Detalle = {
  id: number; grupo_id: number; grupo: string; grupoCodigo: string; numero: number; codigo: string; tema: string | null;
  inicio: string; cierre_previsto: string | null; estado: string; totalEstudiantes: number;
  presentes: { estudiante_id: number; nombre: string; fecha: string; estado: string }[];
  ausentes: { id: number; nombre: string; cedula: string }[];
};

export default function EnVivoCliente({
  abiertas, detalles, seleccionada: inicial, zona = ZONA_INSTITUTO,
}: {
  abiertas: { id: number; codigo: string; numero: number; grupo: string; tema: string | null; inicio: string }[];
  detalles: Record<number, Detalle | null>;
  seleccionada: number | null;
  zona?: string;
}) {
  const router = useRouter();
  const [id, setId] = useState<number | null>(inicial);
  const [qr, setQr] = useState<string | null>(null);
  const s = id ? detalles[id] : null;

  // Tiempo real: refresca la página cuando alguien marca asistencia o cambia una sesión.
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
    import("@supabase/supabase-js").then(({ createClient }) => {
      const cliente = createClient(url, key);
      const canal = cliente.channel("en-vivo")
        .on("postgres_changes", { event: "*", schema: "public", table: "asistencia" }, () => router.refresh())
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sesion_clase" }, () => router.refresh())
        .subscribe();
      return () => { cliente.removeChannel(canal); };
    });
  }, [router]);

  // Genera el QR del grupo cuando cambia la sesión seleccionada.
  useEffect(() => {
    if (s) QRCode.toDataURL(`${window.location.origin}/g/${s.grupoCodigo}`, { width: 420, margin: 1 })
      .then(setQr).catch(() => setQr(null));
  }, [s]);

  if (!abiertas.length) {
    return (
      <div className="card vacio">
        No hay sesiones abiertas. Abre una desde la pestaña <Link href="/admin/grupos"><b>Grupos</b></Link>.
      </div>
    );
  }

  const restante = s?.cierre_previsto ? new Date(s.cierre_previsto).getTime() - Date.now() : 0;
  const restanteTxt = restante > 0
    ? `${Math.floor(restante / 60000)}m ${String(Math.floor((restante % 60000) / 1000)).padStart(2, "0")}s`
    : "cerrando…";

  return (
    <>
      {abiertas.length > 1 && (
        <p className="accion-linea">
          {abiertas.map(x => (
            <button key={x.id} className={`btn small ${x.id === id ? "primary" : ""}`} onClick={() => setId(x.id)}>
              {x.grupo} · {x.codigo}
            </button>
          ))}
        </p>
      )}
      {!s ? <div className="card vacio">Selecciona una sesión.</div> : (
        <>
          <div className="card" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h1 style={{ fontSize: 19 }}>{s.grupo}</h1>
              <p className="muted">Clase N.º {String(s.numero).padStart(2, "0")} · {s.tema || "Sin tema"} · {fechaHoraLocal(s.inicio, zona)}</p>
              <p className="muted">Código: <span className="chip codigo">{s.codigo}</span></p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="muted">Cierra en</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "var(--primario)" }}>{restanteTxt}</div>
              <form action={async (fd) => {
                if (!confirm("¿Cerrar la sesión y generar el reporte de inasistencias?")) return;
                await accionCerrarSesion(fd);
                router.refresh();
              }}>
                <input type="hidden" name="id" value={s.id} />
                <button className="btn danger" type="submit">🔒 Cerrar sesión ahora</button>
              </form>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "300px 1fr 1fr", gap: 16 }}>
            <div className="card centro">
              <h3>Escanear para marcar asistencia</h3>
              {qr ? <img src={qr} alt="QR del grupo" style={{ width: "100%", imageRendering: "pixelated" }} /> : <p className="muted">Generando QR…</p>}
              <p className="muted" style={{ margin: "6px 0 0" }}>QR permanente del grupo — funciona en todas las sesiones.</p>
            </div>
            <div className="card">
              <h2>✅ Registros en vivo ({s.presentes.length} / {s.totalEstudiantes})</h2>
              <ul className="feed">
                {s.presentes.map(p => (
                  <li key={p.estudiante_id}>✅ <b>{p.nombre}</b> <span className="muted">{horaLocal(p.fecha, zona)}</span></li>
                ))}
                {s.presentes.length === 0 && <li className="muted">Esperando el primer registro…</li>}
              </ul>
            </div>
            <div className="card">
              <h2>⛔ Sin registrar ({s.ausentes.length})</h2>
              <ul className="feed">
                {s.ausentes.map(a => <li key={a.id}>⛔ {a.nombre} <span className="muted">{a.cedula}</span></li>)}
                {s.ausentes.length === 0 && <li className="muted">¡Todos presentes! 🎉</li>}
              </ul>
            </div>
          </div>
        </>
      )}
    </>
  );
}
