"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { isAdminRoute } from "@/lib/analytics";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Componente centralizado para enviar page_view en cada navegación.
 * También actualiza window['ga-disable-...'] según la ruta.
 * 
 * IMPORTANTE: Debe estar envuelto en <Suspense> porque usa useSearchParams()
 * con export estático.
 */
export function AnalyticsPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!GA_ID || !pathname) return;

    const isAdmin = isAdminRoute(pathname);
    
    // Actualizar ga-disable en cada cambio de ruta
    if (typeof window !== "undefined") {
      window[`ga-disable-${GA_ID}` as keyof Window] = isAdmin as never;
    }

    // No enviar page_view en rutas de administración
    if (isAdmin) return;

    // Esperar al siguiente frame para que document.title se actualice
    requestAnimationFrame(() => {
      if (typeof window !== "undefined" && window.gtag) {
        const url = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : "");
        
        window.gtag("event", "page_view", {
          page_title: document.title,
          page_location: window.location.href,
          page_path: url,
        });
      }
    });
  }, [pathname, searchParams]);

  return null;
}
