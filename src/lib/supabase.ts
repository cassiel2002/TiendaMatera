import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Modo demo: datos de prueba en memoria, sin Supabase (ver lib/demo). */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const url = IS_DEMO ? "https://demo.invalid" : process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = IS_DEMO ? "demo" : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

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
      // En el build normal IS_DEMO es false y este import ni siquiera se empaqueta.
      ...(IS_DEMO
        ? {
            global: {
              fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
                (await import("./demo/backend")).demoFetch(input, init),
            },
          }
        : {}),
    });
  }
  return client;
}
