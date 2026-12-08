import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_CARNET } from "@/lib/datos";

export const dynamic = "force-dynamic";

/** Cierra la sesión del estudiante (cookie de carnet) y regresa al ingreso. */
export async function GET(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/ingresar", request.url));
  res.cookies.delete(COOKIE_CARNET);
  return res;
}
