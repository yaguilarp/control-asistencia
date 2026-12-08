"use client";

import { useActionState, useState } from "react";
import { iniciarSesion } from "@/lib/acciones";
import FormularioCarnet from "@/components/FormularioCarnet";
import FormularioIngresar from "@/components/FormularioIngresar";

type Tab = "estudiante" | "docente";

/**
 * Formulario de autenticación único del sistema:
 *  · Estudiante → ingresa solo su carnet (CI) —o su cuenta, según el modo—
 *    y accede al portal de bienvenida con su avance de asistencia.
 *  · Docente / Administrador → usuario y contraseña para el panel.
 */
export default function FormularioUnico({ modoAutenticado, inicial, next }: {
  modoAutenticado: boolean;
  inicial: Tab;
  next: string;
}) {
  const [tab, setTab] = useState<Tab>(inicial);
  const [r, accion, pendiente] = useActionState<{ error?: string }, FormData>(iniciarSesion, {});

  return (
    <>
      <div className="segmentos" role="tablist">
        <button type="button" className={tab === "estudiante" ? "activo" : ""} onClick={() => setTab("estudiante")}>
          🎓 Estudiante
        </button>
        <button type="button" className={tab === "docente" ? "activo" : ""} onClick={() => setTab("docente")}>
          🧑‍🏫 Docente / Admin
        </button>
      </div>

      {tab === "estudiante" ? (
        <div style={{ marginTop: 14 }}>
          {modoAutenticado ? <FormularioIngresar next={next} /> : <FormularioCarnet next={next} />}
        </div>
      ) : (
        <form action={accion} style={{ marginTop: 14 }}>
          <label className="campo">
            <span>Usuario</span>
            <input name="usuario" required autoFocus autoComplete="username" placeholder="docente o admin" />
          </label>
          <label className="campo">
            <span>Contraseña</span>
            <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
          </label>
          <button className="btn-primario" type="submit" disabled={pendiente} style={{ width: "100%", marginTop: 14 }}>
            {pendiente ? "Ingresando…" : "Ingresar al panel →"}
          </button>
          {r.error && <p className="error-caja" style={{ marginTop: 10 }}>{r.error}</p>}
          <p className="nota-paso">
            Acceso reservado al docente y administrador del curso.
          </p>
        </form>
      )}

      <style>{`
        .segmentos{display:grid;grid-template-columns:1fr 1fr;background:#f1f5f9;border-radius:10px;padding:4px;gap:4px}
        .segmentos button{border:0;background:transparent;border-radius:8px;padding:9px 6px;font-family:inherit;
          font-size:13.5px;font-weight:600;color:var(--muted);cursor:pointer;transition:all .15s}
        .segmentos button.activo{background:#fff;color:var(--texto);box-shadow:0 1px 6px rgba(0,0,0,.12)}
        .campo span{display:block;font-size:12px;font-weight:600;color:var(--muted);margin:4px 0 4px;text-align:left}
        .btn-primario{padding:11px 14px;border-radius:10px;border:0;background:var(--primario);color:#fff;
          font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
        .btn-primario:hover:not(:disabled){background:#1d4ed8}
        .btn-primario:disabled{opacity:.6;cursor:wait}
        .nota-paso{margin:12px 0 0;font-size:12.5px;color:var(--muted);background:var(--primario-suave);
          border-radius:8px;padding:9px 12px}
      `}</style>
    </>
  );
}
