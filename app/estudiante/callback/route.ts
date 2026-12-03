import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuth } from "@/lib/supabase-auth";
import { autoVincularPorCorreo } from "@/lib/datos";

export const dynamic = "force-dynamic";

/**
 * Callback de Supabase Auth (OAuth Google y confirmación de correo, flujo PKCE).
 * Establece la sesión y, si el correo coincide con una ficha sin cuenta,
 * la vincula automáticamente; si no, envía a la pantalla de vinculación.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") ? nextParam : "/estudiante";

  if (code) {
    const supabase = await supabaseAuth();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) await autoVincularPorCorreo(user.id, user.email);
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/estudiante/ingresar?error=auth`);
}
