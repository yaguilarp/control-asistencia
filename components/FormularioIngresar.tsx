"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

/** Logo oficial de Google. */
function LogoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Ingreso del estudiante (Google o correo). Después de la sesión, la app
 * pedirá el carnet para asociar los datos del estudiante indicado.
 */
export default function FormularioIngresar({ next }: { next: string }) {
  const router = useRouter();
  const [modo, setModo] = useState<"ingresar" | "crear">("ingresar");
  const [cargando, setCargando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );

  function destinoCallback() {
    return `${window.location.origin}/estudiante/callback?next=${encodeURIComponent(next)}`;
  }

  async function ingresarGoogle() {
    setError(null); setExito(null); setCargando("google");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: destinoCallback() },
    });
    if (error) { setError(error.message); setCargando(null); }
  }

  async function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError(null); setExito(null);
    const fd = new FormData(ev.currentTarget);
    const correo = String(fd.get("correo") || "").trim();
    const password = String(fd.get("password") || "");

    if (modo === "crear") {
      setCargando("crear");
      const { error, data } = await supabase.auth.signUp({
        email: correo, password,
        options: { emailRedirectTo: destinoCallback() },
      });
      setCargando(null);
      if (error) { setError(error.message); return; }
      if (data.session) { router.push(next); router.refresh(); return; }
      setExito("Cuenta creada ✅ — revisá tu correo y seguí el enlace de confirmación para entrar.");
      return;
    }

    setCargando("ingresar");
    const { error } = await supabase.auth.signInWithPassword({ email: correo, password });
    setCargando(null);
    if (error) { setError("Correo o contraseña incorrectos."); return; }
    router.push(next);
    router.refresh();
  }

  return (
    <>
      <button className="btn-google" type="button" onClick={ingresarGoogle} disabled={!!cargando}>
        <LogoGoogle />
        <span>{cargando === "google" ? "Conectando con Google…" : "Continuar con Google"}</span>
      </button>

      <div className="separador-o"><span>o con tu correo</span></div>

      <div className="segmentos" role="tablist">
        <button type="button" className={modo === "ingresar" ? "activo" : ""} onClick={() => { setModo("ingresar"); setError(null); }}>
          Iniciar sesión
        </button>
        <button type="button" className={modo === "crear" ? "activo" : ""} onClick={() => { setModo("crear"); setError(null); }}>
          Crear cuenta
        </button>
      </div>

      <form onSubmit={enviar} style={{ marginTop: 14 }}>
        <label className="campo">
          <span>Correo electrónico</span>
          <input name="correo" type="email" required autoComplete="email" placeholder="tunombre@gmail.com" />
        </label>
        <label className="campo">
          <span>Contraseña {modo === "crear" && <em>(mínimo 6 caracteres)</em>}</span>
          <input name="password" type="password" required minLength={6}
            autoComplete={modo === "crear" ? "new-password" : "current-password"} placeholder="••••••••" />
        </label>
        <button className="btn-primario" type="submit" disabled={!!cargando}>
          {cargando === "crear" ? "Creando cuenta…" : cargando === "ingresar" ? "Ingresando…" : modo === "crear" ? "Crear mi cuenta →" : "Iniciar sesión →"}
        </button>
      </form>

      {modo === "crear" && (
        <p className="nota-paso">
          💡 Después de crear tu cuenta te pediremos tu <b>carnet (CI)</b> para asociar tus datos.
        </p>
      )}

      {error && <p className="error-caja" style={{ marginTop: 12 }}>{error}</p>}
      {exito && <p className="exito-caja" style={{ marginTop: 12 }}>{exito}</p>}

      <style>{`
        .btn-google{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:11px 14px;
          border-radius:10px;border:1px solid var(--borde);background:#fff;color:var(--texto);
          font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;transition:box-shadow .15s}
        .btn-google:hover:not(:disabled){box-shadow:0 2px 10px rgba(0,0,0,.08)}
        .btn-google:disabled{opacity:.6;cursor:wait}
        .separador-o{display:flex;align-items:center;gap:12px;margin:16px 0 12px;color:var(--muted);font-size:11.5px;
          text-transform:uppercase;letter-spacing:.8px}
        .separador-o::before,.separador-o::after{content:"";flex:1;height:1px;background:var(--borde)}
        .segmentos{display:grid;grid-template-columns:1fr 1fr;background:#f1f5f9;border-radius:10px;padding:4px;gap:4px}
        .segmentos button{border:0;background:transparent;border-radius:8px;padding:8px 6px;font-family:inherit;
          font-size:13px;font-weight:600;color:var(--muted);cursor:pointer;transition:all .15s}
        .segmentos button.activo{background:#fff;color:var(--texto);box-shadow:0 1px 6px rgba(0,0,0,.12)}
        .campo span{display:block;font-size:12px;font-weight:600;color:var(--muted);margin:12px 0 4px;text-align:left}
        .campo em{font-style:normal;font-weight:400;opacity:.8}
        .btn-primario{width:100%;margin-top:16px;padding:11px 14px;border-radius:10px;border:0;
          background:var(--primario);color:#fff;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
        .btn-primario:hover:not(:disabled){background:#1d4ed8}
        .btn-primario:disabled{opacity:.6;cursor:wait}
        .nota-paso{margin:14px 0 0;font-size:12.5px;color:var(--muted);background:var(--primario-suave);
          border-radius:8px;padding:9px 12px}
      `}</style>
    </>
  );
}
