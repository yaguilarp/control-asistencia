"use client";

import { useRouter } from "next/navigation";

/** Recarga los datos del portal (Server Components) para ver cambios del docente
 *  o de la sesión (apertura, cierre, registro manual) sin salir de la página. */
export default function BotonRefrescar() {
  const router = useRouter();
  return (
    <button className="btn ghost small" type="button" onClick={() => router.refresh()} style={{ marginTop: 8 }}>
      🔄 Actualizar
    </button>
  );
}
