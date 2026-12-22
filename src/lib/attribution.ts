/**
 * Attribution tracking: captura utm_* y referrer para saber de dónde vienen los pedidos.
 * Se guarda en localStorage por 30 días (o memoria si falla).
 */

const STORAGE_KEY = "rdm-attribution-v1";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

export interface Attribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  referrer_domain?: string;
  captured_at: number;
}

// Fallback en memoria si localStorage falla
let memoryAttribution: Attribution | null = null;

/**
 * Normaliza un valor: minúsculas, solo [a-z0-9._-], máx 80 caracteres.
 */
function normalize(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 80);
  return cleaned || undefined;
}

/**
 * Deduce el origen del dominio del referrer.
 */
function inferSource(referrer: string): string | undefined {
  try {
    const url = new URL(referrer);
    const host = url.hostname.toLowerCase();

    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("facebook.com") || host.includes("fb.com") || host.includes("m.facebook.com")) return "facebook";
    if (host.includes("wa.me") || host.includes("whatsapp.com")) return "whatsapp";
    if (host.match(/google\.[a-z]+$/)) return "google";
    if (host.includes("rinconmate.com.ar")) return "web";

    // Otros: usar el dominio raíz
    const parts = host.split(".");
    return parts.length >= 2 ? parts.slice(-2).join(".") : host;
  } catch {
    return undefined;
  }
}

/**
 * Captura la attribution actual: UTM params o referrer.
 * Solo se actualiza si hay UTM nuevos o es la primera visita.
 */
export function captureAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = normalize(params.get("utm_source"));
    const utmMedium = normalize(params.get("utm_medium"));
    const utmCampaign = normalize(params.get("utm_campaign"));

    // Si hay UTM, reemplazar siempre
    if (utmSource || utmMedium || utmCampaign) {
      const attribution: Attribution = {
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        captured_at: Date.now(),
      };
      saveAttribution(attribution);
      return attribution;
    }

    // Si no hay UTM, revisar si ya tenemos attribution guardada
    const existing = loadAttribution();
    if (existing) return existing;

    // Primera visita sin UTM: inferir del referrer
    const referrer = document.referrer;
    if (!referrer) {
      const direct: Attribution = {
        referrer_domain: "directo",
        captured_at: Date.now(),
      };
      saveAttribution(direct);
      return direct;
    }

    const source = inferSource(referrer);
    const fromReferrer: Attribution = {
      utm_source: source,
      referrer_domain: source,
      captured_at: Date.now(),
    };
    saveAttribution(fromReferrer);
    return fromReferrer;
  } catch {
    return null;
  }
}

/**
 * Carga la attribution guardada (si no expiró).
 */
export function loadAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return memoryAttribution;

    const parsed = JSON.parse(stored) as Attribution;
    if (Date.now() - parsed.captured_at > TTL_MS) {
      localStorage.removeItem(STORAGE_KEY);
      memoryAttribution = null;
      return null;
    }

    return parsed;
  } catch {
    return memoryAttribution;
  }
}

/**
 * Guarda la attribution en localStorage (con fallback a memoria).
 */
function saveAttribution(attribution: Attribution): void {
  memoryAttribution = attribution;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  } catch {
    // localStorage falló (modo privado, etc.), quedamos solo con memoria
  }
}
