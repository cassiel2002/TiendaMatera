/**
 * Google Analytics 4 e-commerce events.
 * No hace nada si gtag no existe (GA_ID vacío o modo demo).
 * Nunca manda datos personales (nombre, teléfono, dirección, notas).
 * Bloquea todos los eventos en rutas /admin/*.
 */

import type { Product } from "./types";
import { siteConfig } from "./config";

// Tipo global de gtag (viene de gtag.js)
declare global {
  interface Window {
    gtag?: (command: string, ...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const CURRENCY = "ARS";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const BASE_PATH = siteConfig.basePath.replace(/\/$/, "");

/**
 * Patrón de las rutas del panel. Acepta la ruta con basePath
 * (window.location.pathname → /productos/admin/pedidos/) y sin basePath
 * (usePathname() → /admin/pedidos). Sólo coincide con el segmento exacto
 * "admin": /admin, /admin/ y /admin/... sí; /administrar no.
 *
 * Se exporta como string porque el script inline de layout.tsx (que corre
 * antes de React) usa exactamente el mismo patrón.
 */
export const ADMIN_PATH_PATTERN = `^(?:${escapeRegExp(BASE_PATH)})?/admin(?:/|$)`;
const ADMIN_PATH_RE = new RegExp(ADMIN_PATH_PATTERN);

/** Pura: sirve también fuera del navegador (tests, build). */
export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATH_RE.test(pathname);
}

/**
 * Verifica si una ruta es del panel de administración.
 * Si se omite `pathname`, usa window.location.pathname.
 */
export function isAdminRoute(pathname?: string): boolean {
  if (pathname !== undefined) return isAdminPath(pathname);
  if (typeof window === "undefined") return false;
  return isAdminPath(window.location.pathname);
}

function gtag(...args: unknown[]): void {
  // No enviar eventos en rutas de administración
  if (isAdminRoute()) return;
  
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag(...(args as [string, ...unknown[]]));
  }
}

interface GAItem {
  item_id: string;
  item_name: string;
  item_category?: string;
  price: number;
  quantity: number;
}

function toItem(
  product: Pick<Product, "slug" | "name"> & { price: number | string },
  quantity: number,
  category?: string | null,
): GAItem {
  return {
    item_id: product.slug,
    item_name: product.name,
    item_category: category || undefined,
    price: typeof product.price === "string" ? Number(product.price) : product.price,
    quantity,
  };
}

/** Catálogo o categoría visible */
export function viewItemList(items: Product[], listName: string, category?: string | null): void {
  gtag("event", "view_item_list", {
    item_list_name: listName,
    items: items.slice(0, 20).map((p) => toItem(p, 1, category)),
    currency: CURRENCY,
  });
}

/** Click en tarjeta de producto */
export function selectItem(product: Product, listName?: string, category?: string | null): void {
  gtag("event", "select_item", {
    item_list_name: listName || "Catalog",
    items: [toItem(product, 1, category)],
    currency: CURRENCY,
  });
}

/** Detalle del producto */
export function viewItem(product: Product, category?: string | null): void {
  const price = typeof product.price === "string" ? Number(product.price) : product.price;
  gtag("event", "view_item", {
    items: [toItem(product, 1, category)],
    value: price,
    currency: CURRENCY,
  });
}

/** Agregar al carrito */
export function addToCart(
  product: Pick<Product, "slug" | "name"> & { price: number | string },
  quantity: number,
  category?: string | null
): void {
  const price = typeof product.price === "string" ? Number(product.price) : product.price;
  gtag("event", "add_to_cart", {
    items: [toItem(product, quantity, category)],
    value: price * quantity,
    currency: CURRENCY,
  });
}

/** Quitar del carrito (recibe id, name, price por separado) */
export function removeFromCart(productId: string, name: string, price: number, quantity: number): void {
  gtag("event", "remove_from_cart", {
    items: [toItem({ slug: productId, name, price }, quantity)],
    value: price * quantity,
    currency: CURRENCY,
  });
}

/** Ver carrito (drawer o /carrito) */
export function viewCart(
  items: Array<{ slug: string; name: string; price: number; quantity: number; category?: string | null }>,
): void {
  const value = items.reduce((n, i) => n + i.price * i.quantity, 0);
  gtag("event", "view_cart", {
    items: items.map((i) => toItem({ slug: i.slug, name: i.name, price: i.price }, i.quantity, i.category)),
    value,
    currency: CURRENCY,
  });
}

/** Primer foco en el formulario de checkout (una vez por sesión) */
let checkoutBegun = false;
export function beginCheckout(
  items: Array<{ slug: string; name: string; price: number; quantity: number; category?: string | null }>,
): void {
  if (checkoutBegun) return;
  checkoutBegun = true;

  const value = items.reduce((n, i) => n + i.price * i.quantity, 0);
  gtag("event", "begin_checkout", {
    items: items.map((i) => toItem({ slug: i.slug, name: i.name, price: i.price }, i.quantity, i.category)),
    value,
    currency: CURRENCY,
  });
}

/** Pedido creado (generate_lead porque no hay pago online) */
export function generateLead(
  items: Array<{ name: string; quantity: number; unit_price: number; line_total: number }>,
  total: number,
  transactionId?: string | null,
): void {
  gtag("event", "generate_lead", {
    transaction_id: transactionId || undefined,
    value: total,
    currency: CURRENCY,
    items: items.map((i) => ({
      item_id: i.name.toLowerCase().replace(/\s+/g, "-"),
      item_name: i.name,
      price: i.unit_price,
      quantity: i.quantity,
    })),
    transport_type: "beacon", // Garantiza envío antes de salir a WhatsApp
  });
}
