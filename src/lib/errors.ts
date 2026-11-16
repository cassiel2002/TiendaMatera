interface MaybePgError {
  code?: string;
  message?: string;
  details?: string;
}

/**
 * Traduce errores de Supabase/Postgres a mensajes útiles para el usuario.
 * Los mensajes de nuestras funciones (create_order, etc.) ya vienen en
 * español y se muestran tal cual.
 */
export function toUserMessage(error: unknown): string {
  if (!error) return "Ocurrió un error inesperado.";
  const e = error as MaybePgError;
  const message = e.message ?? String(error);

  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) {
    return "No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.";
  }
  switch (e.code) {
    case "P0001": // raise exception de nuestras funciones
    case "22023":
      return message;
    case "23505":
      if (/slug/.test(message)) return "Ya existe otro registro con esa URL (slug). Cambiala.";
      if (/sku/.test(message)) return "Ya existe otro producto con ese SKU.";
      return "Ese dato ya existe.";
    case "23514":
      return "Algún dato no tiene un formato válido. Revisá los campos.";
    case "42501":
      return "No tenés permisos para hacer esto.";
    case "PGRST116":
      return "No encontramos lo que buscabas.";
  }
  if (/Invalid login credentials/i.test(message)) return "Email o contraseña incorrectos.";
  if (/Email not confirmed/i.test(message)) return "Falta confirmar el email de este usuario en Supabase.";
  if (/Falta configurar Supabase/.test(message)) return message;
  return "Ocurrió un error inesperado. Intentá de nuevo.";
}
