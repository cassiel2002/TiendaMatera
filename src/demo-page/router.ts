/**
 * Router por #hash para la demo en una sola página (las páginas publicadas
 * sólo conservan un #nombre simple en la URL). Traduce las rutas de la app
 * ("/producto/?p=x", "/admin/pedidos/") a hashes ("#producto-x", "#admin-pedidos") y viceversa.
 */
import { useSyncExternalStore } from "react";

const ADMIN_PAGES = ["pedidos", "registrar-venta", "productos", "categorias"];

export function hrefToHash(href: string): string {
  if (href.startsWith("#")) return href;
  const url = new URL(href, "https://x.invalid");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const q = url.searchParams;
  if (path === "/") return q.get("categoria") ? `#categoria-${q.get("categoria")}` : "#inicio";
  if (path === "/producto") return `#producto-${q.get("p") ?? ""}`;
  if (path === "/carrito") return "#carrito";
  if (path === "/admin") return "#admin";
  if (path === "/admin/productos/editar") return q.get("id") ? `#admin-editar-${q.get("id")}` : "#admin-editar";
  const m = path.match(/^\/admin\/([a-z-]+)$/);
  if (m) return `#admin-${m[1]}`;
  return "#inicio";
}

export interface DemoLocation {
  pathname: string;
  search: URLSearchParams;
  /** id de una sección para scrollear (ej. #catalogo) */
  anchor: string | null;
}

export function hashToLocation(hash: string): DemoLocation {
  const h = hash.replace(/^#/, "");
  const loc = (pathname: string, search = "", anchor: string | null = null) => ({
    pathname,
    search: new URLSearchParams(search),
    anchor,
  });
  if (!h || h === "inicio") return loc("/");
  if (h.startsWith("categoria-")) return loc("/", `categoria=${h.slice(10)}`);
  if (h.startsWith("producto-")) return loc("/producto/", `p=${h.slice(9)}`);
  if (h === "carrito") return loc("/carrito/");
  if (h === "admin") return loc("/admin/");
  if (h === "admin-editar") return loc("/admin/productos/editar/");
  if (h.startsWith("admin-editar-")) return loc("/admin/productos/editar/", `id=${h.slice(13)}`);
  const page = h.replace(/^admin-/, "");
  if (h.startsWith("admin-") && ADMIN_PAGES.includes(page)) return loc(`/admin/${page}/`);
  return loc("/", "", h); // ej. #catalogo: inicio + scroll a la sección
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash, () => "");
}

export function navigate(href: string, { replace = false } = {}) {
  const hash = hrefToHash(href);
  if (replace) {
    history.replaceState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else if (window.location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = hash;
  }
}
