import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refresca la sesión de Supabase Auth de los estudiantes antes de cada
 * petición (transferencia de tokens a cookies).
 *
 * La protección de las rutas de estudiante depende del modo configurado en la
 * base de datos (parametro `autenticacion_sistema`):
 *  · 1 = requiere cuenta → sin sesión redirige al ingreso
 *  · 0 = acceso directo por carnet → sin protección aquí; cada página
 *        verifica la cookie `ca_carnet`
 * El resultado del modo se cachea 15 s para no consultar en cada request.
 */
let cacheModo: { valor: boolean; expira: number } | null = null;

async function modoAutenticado(): Promise<boolean> {
  if (cacheModo && cacheModo.expira > Date.now()) return cacheModo.valor;
  let valor = false;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
    const res = await fetch(`${url}/rest/v1/parametro?clave=eq.autenticacion_sistema&select=valor`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store",
    });
    const data = (await res.json()) as { valor?: string }[];
    valor = data?.[0]?.valor === "1";
  } catch {
    valor = false; // sin configuración → modo sin autenticación (0)
  }
  cacheModo = { valor, expira: Date.now() + 15000 };
  return valor;
}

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

  if (await modoAutenticado()) {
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
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
