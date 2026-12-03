"use client";

import { useActionState } from "react";
import { accionRegistrarAsistenciaAuth } from "@/lib/acciones";

type R = {
  error?: string; estudiante?: string; grupo?: string; sesion?: string; estado?: string;
  hora?: string; porcentaje?: number; elegibleExamen?: boolean;
};

/** Botón de check-in del portal autenticado (usa la sesión; sin token ni cédula). */
export default function BotonMarcarAuth({ codigo }: { codigo: string }) {
  const [r, accion, pendiente] = useActionState<R, FormData>(accionRegistrarAsistenciaAuth, {});

  return (
    <>
      <form action={accion}>
        <input type="hidden" name="codigo" value={codigo} />
        <button className="btn primary" type="submit" disabled={pendiente} style={{ marginTop: 10 }}>
          {pendiente ? "Registrando…" : "✅ Registrar mi asistencia ahora"}
        </button>
      </form>
      {r.error && <p className="error-caja" style={{ marginTop: 8 }}>{r.error}</p>}
      {r.estudiante && (
        <p className="exito-caja" style={{ marginTop: 8 }}>
          ✔️ Registrado{r.sesion ? ` en la ${r.sesion}` : ""}
          {r.hora ? ` a las ${new Date(r.hora).toLocaleTimeString("es")}` : ""} · Acumulado: <b>{r.porcentaje}%</b>
        </p>
      )}
    </>
  );
}
