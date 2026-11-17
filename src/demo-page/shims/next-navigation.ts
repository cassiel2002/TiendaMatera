import { hashToLocation, navigate, useHash } from "../router";

/** Reemplazo de next/navigation para la demo. */
export function usePathname() {
  return hashToLocation(useHash()).pathname;
}
export function useSearchParams() {
  return hashToLocation(useHash()).search;
}
export function useRouter() {
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => navigate(href, { replace: true }),
    back: () => history.back(),
    refresh: () => undefined,
    prefetch: () => undefined,
  };
}
