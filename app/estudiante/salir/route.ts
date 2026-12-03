import { NextResponse, type NextRequest } from "next/server";
import { autenticacionSistema, COOKIE_CARNET } from "@/lib/datos";
import { supabaseAuth } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

/** Cierra la sesión del estudiante (cookie de carnet y/o Supabase Auth) y regresa al ingreso. */
export async function GET(request: NextRequest) {
  if (await autenticacionSistema()) {
    const supabase = await supabaseAuth();
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/estudiante/ingresar", request.url));
  }
  // Modo sin autenticación: borrar la cookie de carnet.
  const res = NextResponse.redirect(new URL("/estudiante/ingresar", request.url));
  res.cookies.delete(COOKIE_CARNET);
  return res;
}
