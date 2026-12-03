import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/**
 * Cliente Supabase AUTH del servidor, ligado a las cookies del usuario
 * (sesiones de estudiantes). Solo usar en Server Components, Server Actions
 * y Route Handlers — nunca en componentes de cliente.
 */
export async function supabaseAuth() {
  const cookieStore = await cookies();
  return createServerClient(url, publicKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // En Server Components no se pueden escribir cookies; el refresco
          // de sesión lo hace el middleware antes de renderizar.
        }
      },
    },
  });
}
