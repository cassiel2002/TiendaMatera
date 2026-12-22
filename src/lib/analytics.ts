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

/**
 * Verifica si una ruta es del panel de administración.
 * @param pathname - Ruta a verificar. Si se omite, usa window.location.pathname
 * @returns true si es ruta de admin
 * 
 * IMPORTANTE: usePathname() devuelve la ruta SIN basePath (/admin/pedidos)
 *            window.location.pathname devuelve CON basePath (/productos/admin/pedidos)
 */
export function isAdminRoute(pathname?: string): boolean {
  if (typeof window === "undefined") return false;
  
  const path = pathname ?? window.location.pathname;
  
  // Si la ruta ya incluye el basePath, comparar directamente
  if (path.startsWith(siteConfig.basePath)) {
    return path.startsWith(`${siteConfig.basePath}/admin`);
  }
  
  // Si es ruta de Next.js (sin basePath), comparar sin prefijo
  return path.startsWith("/admin");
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
