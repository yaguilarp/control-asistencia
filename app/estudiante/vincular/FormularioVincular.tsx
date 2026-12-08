"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { accionBuscarFicha, accionVincularEstudiante, type FichaEncontrada } from "@/lib/acciones";

/**
 * Asociación en 2 pasos: ingresás tu carnet (CI), mostramos la ficha encontrada
 * y confirmás para asociar esta cuenta con ese estudiante.
 */
export default function FormularioVincular() {
  const router = useRouter();
  const [paso, setPaso] = useState<"buscar" | "confirmar">("buscar");
  const [buscando, setBuscando] = useState(false);
  const [asociando, setAsociando] = useState(false);
  const [ficha, setFicha] = useState<FichaEncontrada | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cedula, setCedula] = useState("");

  async function buscar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError(null); setBuscando(true);
    const fd = new FormData(ev.currentTarget);
    const r = await accionBuscarFicha(fd);
    setBuscando(false);
    if (r.error) { setError(r.error); return; }
    setFicha(r.ficha!);
    setPaso("confirmar");
  }

  async function asociar() {
    if (!ficha) return;
    setError(null); setAsociando(true);
    const r = await accionVincularEstudiante(ficha.cedula);
    setAsociando(false);
    if (r.error) { setError(r.error); return; }
    router.push("/estudiante");
    router.refresh();
  }

  if (paso === "confirmar" && ficha) {
    return (
      <>
        <div className="ficha-encontrada">
          <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>Encontramos tu ficha en la base de datos</p>
          <h2 style={{ margin: "8px 0 4px", fontSize: 17 }}>{ficha.nombre}</h2>
          <p style={{ margin: "0 0 10px" }}>
            <span className="chip codigo">{ficha.cedula}</span>{" "}
            <span className="chip info">{ficha.grupo}</span>{" "}
            {ficha.carrera && <span className="chip">{ficha.carrera}</span>}
          </p>
          <p style={{ margin: 0, fontSize: 12.5 }}>
            {ficha.origen === "Excel"
              ? "📥 Tus datos vienen de la lista oficial: solo podrás actualizar celular y correo."
              : "✏️ Al asociar podrás completar tu información personal (nunca CI, carrera ni grupo)."}
          </p>
        </div>
        <p className="muted" style={{ fontSize: 12.5, textAlign: "left", margin: "10px 0 0" }}>
          ¿Sos <b>{ficha.nombre}</b>? Al confirmar, esta cuenta queda asociada a ese estudiante.
        </p>
        <button className="btn-primario" type="button" onClick={asociar} disabled={asociando} style={{ width: "100%", marginTop: 12 }}>
          {asociando ? "Asociando…" : "✓ Soy yo — asociar mi cuenta"}
        </button>
        <button className="btn ghost" type="button" onClick={() => { setPaso("buscar"); setFicha(null); }} style={{ width: "100%", marginTop: 8 }}>
          No soy yo — buscar otro carnet
        </button>
        {error && <p className="error-caja" style={{ marginTop: 10 }}>{error}</p>}

        <style>{`
          .ficha-encontrada{background:var(--primario-suave);border-radius:12px;padding:14px 16px;text-align:left}
          .btn-primario{padding:11px 14px;border-radius:10px;border:0;background:var(--primario);color:#fff;
            font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
          .btn-primario:hover:not(:disabled){background:#1d4ed8}
          .btn-primario:disabled{opacity:.6;cursor:wait}
        `}</style>
      </>
    );
  }

  return (
    <>
      <form onSubmit={buscar}>
        <label className="campo">
          <span>N.º de carnet (CI)</span>
          <input name="cedula" required autoFocus inputMode="numeric" placeholder="Ej: 10525690"
            value={cedula} onChange={e => setCedula(e.target.value)} />
        </label>
        <button className="btn-primario" type="submit" disabled={buscando} style={{ width: "100%", marginTop: 14 }}>
          {buscando ? "Buscando…" : "🔍 Buscar mis datos"}
        </button>
      </form>
      <p className="nota-paso">
        Si tu carnet está en la base de datos, te mostraremos tu ficha para confirmar y completar tu información.
      </p>
      {error && (
        <div style={{ marginTop: 10 }}>
          <p className="error-caja">{error}</p>
          {error.includes("no está en la base de datos") && (
            <p className="sugerencia-registro">
              📝 ¿Aún no te registraste? Completa el formulario de registro con tus datos y vuelve a intentarlo.
              <a className="btn primary" href="/acceso" style={{ width: "100%", marginTop: 8, textAlign: "center" }}>
                Registrar mi información →
              </a>
            </p>
          )}
        </div>
      )}

      <style>{`
        .campo span{display:block;font-size:12px;font-weight:600;color:var(--muted);margin:4px 0 4px;text-align:left}
        .btn-primario{padding:11px 14px;border-radius:10px;border:0;background:var(--primario);color:#fff;
          font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
        .btn-primario:hover:not(:disabled){background:#1d4ed8}
        .btn-primario:disabled{opacity:.6;cursor:wait}
        .nota-paso{margin:14px 0 0;font-size:12.5px;color:var(--muted);background:var(--primario-suave);
          border-radius:8px;padding:9px 12px}
        .sugerencia-registro{margin:10px 0 0;font-size:12.5px;color:var(--texto);background:#fffbeb;
          border:1px solid #f59e0b;border-radius:10px;padding:10px 12px}
      `}</style>
    </>
  );
}
