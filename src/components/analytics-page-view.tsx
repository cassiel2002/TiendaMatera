"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { isAdminRoute } from "@/lib/analytics";
import { IS_DEMO } from "@/lib/supabase";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Envía un page_view por cada navegación (carga inicial y navegación interna)
 * y mantiene window['ga-disable-<GA_ID>'] según la ruta, para que el panel
 * nunca mande eventos (tampoco los automáticos de medición mejorada).
 *
 * Va montado una sola vez en el layout raíz, dentro de <Suspense>, porque
 * usa useSearchParams() con export estático.
 *
 * El stub de gtag y el `config` se definen en un script beforeInteractive
 * (layout.tsx), así que window.gtag ya existe cuando corre este efecto y el
 * page_view de la primera carga no se pierde aunque gtag.js todavía no haya
 * terminado de descargarse: queda en dataLayer y se envía al llegar.
 *
 * En GA4 hay que tener DESACTIVADO "Cambios de página basados en eventos del
 * historial del navegador" (Medición mejorada) para no contar doble.
 */
export function AnalyticsPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (IS_DEMO || !GA_ID || !pathname) return;

    const isAdmin = isAdminRoute(pathname);
    (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = isAdmin;
    if (isAdmin) return;

    // Un frame de espera para que Next aplique el <title> de la nueva ruta.
    // (En la ficha de producto el nombre llega después, con los datos: el
    // producto puntual se mide con view_item.)
    const frame = requestAnimationFrame(() => {
      window.gtag?.("event", "page_view", {
        page_title: document.title,
        page_location: window.location.href,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, search]);

  return null;
}
