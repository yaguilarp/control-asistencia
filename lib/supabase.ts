import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/** Cliente SERVER-SIDE (service_role bypassa RLS). Nunca importar desde componentes de cliente. */
export const supabaseServer = createClient(
  url,
  process.env.SUPABASE_SERVICE_ROLE_KEY || publicKey,
  { auth: { persistSession: false } }
);

/** Cliente del navegador (publishable) — solo para suscripciones en tiempo real. */
export function supabaseBrowser() {
  return createClient(url, publicKey, { auth: { persistSession: false } });
}
