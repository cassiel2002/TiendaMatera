import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(url && key);
}

export function getSupabaseUrl(): string {
  return (url ?? "").replace(/\/$/, "");
}

/**
 * Cliente único para el navegador. Usa sólo la clave pública:
 * lo que cada visitante puede leer o escribir lo deciden las políticas RLS.
 */
export function getSupabase(): SupabaseClient {
  if (!url || !key) {
    throw new Error(
      "Falta configurar Supabase. Completá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.",
    );
  }
  if (!client) {
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: "rdm-admin-auth",
      },
    });
  }
  return client;
}
