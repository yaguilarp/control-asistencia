import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuth } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

/** Cierra la sesión del estudiante y regresa al ingreso. */
export async function GET(request: NextRequest) {
  const supabase = await supabaseAuth();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/estudiante/ingresar", request.url));
}
