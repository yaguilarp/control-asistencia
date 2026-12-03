import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refresca la sesión de Supabase Auth de los estudiantes antes de cada
 * petición (transferencia de tokens a cookies). También protege las rutas
 * de estudiante: sin sesión no se accede al check-in ni al portal.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  // Las rutas del estudiante exigen sesión iniciada (el portal y la
  // vinculación deciden después si la cuenta está vinculada a una ficha).
  const esRutaEstudiante = request.nextUrl.pathname.startsWith("/estudiante");
  const esIngreso = request.nextUrl.pathname === "/estudiante/ingresar" ||
    request.nextUrl.pathname === "/estudiante/callback";
  if (esRutaEstudiante && !esIngreso && !user) {
    const urlConSesion = request.nextUrl.clone();
    urlConSesion.pathname = "/estudiante/ingresar";
    urlConSesion.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(urlConSesion);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
