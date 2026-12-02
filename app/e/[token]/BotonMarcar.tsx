"use client";

import { useActionState } from "react";
import { accionMarcarPortal } from "@/lib/acciones";

type R = {
  error?: string; estudiante?: string; grupo?: string; sesion?: string; estado?: string;
  hora?: string; porcentaje?: number; elegibleExamen?: boolean; codigo?: number;
};

export default function BotonMarcar({ token, codigo }: { token: string; codigo: string }) {
  const [r, accion, pendiente] = useActionState<R, FormData>(accionMarcarPortal, {});
  return (
    <>
      <form action={accion}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="codigo" value={codigo} />
        <button className="btn" type="submit" disabled={pendiente} style={{ marginTop: 10 }}>
          {pendiente ? "Registrando…" : "✅ Registrar mi asistencia ahora"}
        </button>
      </form>
      {r.error && <p className="error-caja" style={{ marginTop: 8 }}>{r.error}</p>}
    </>
  );
}
