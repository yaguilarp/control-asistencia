"use client";

import { useActionState } from "react";
import { accionIngresarPorCarnet } from "@/lib/acciones";

/** Ingreso sin autenticación (modo 0): solo el carnet para abrir la sesión. */
export default function FormularioCarnet() {
  const [r, accion, pendiente] = useActionState<{ error?: string }, FormData>(accionIngresarPorCarnet, {});

  return (
    <>
      <form action={accion}>
        <label className="campo">
          <span>N.º de carnet (CI)</span>
          <input name="cedula" required autoFocus inputMode="numeric" placeholder="Ej: 10525690" />
        </label>
        <button className="btn-primario" type="submit" disabled={pendiente} style={{ width: "100%", marginTop: 14 }}>
          {pendiente ? "Ingresando…" : "Entrar a mi clase →"}
        </button>
      </form>
      {r.error && <p className="error-caja" style={{ marginTop: 12 }}>{r.error}</p>}

      <p className="nota-paso">
        Ingresá el carnet con el que te registró tu docente: verás tu información, el enlace de la
        clase virtual y podrás marcar tu asistencia.
      </p>

      <style>{`
        .campo span{display:block;font-size:12px;font-weight:600;color:var(--muted);margin:4px 0 4px;text-align:left}
        .btn-primario{padding:11px 14px;border-radius:10px;border:0;background:var(--primario);color:#fff;
          font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
        .btn-primario:hover:not(:disabled){background:#1d4ed8}
        .btn-primario:disabled{opacity:.6;cursor:wait}
        .nota-paso{margin:14px 0 0;font-size:12.5px;color:var(--muted);background:var(--primario-suave);
          border-radius:8px;padding:9px 12px}
      `}</style>
    </>
  );
}
