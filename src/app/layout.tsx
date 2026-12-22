import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Suspense } from "react";
import "@fontsource-variable/fredoka/index.css";
import "@fontsource-variable/nunito/index.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AnalyticsPageView } from "@/components/analytics-page-view";
import { siteConfig } from "@/lib/config";
import { IS_DEMO } from "@/lib/supabase";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const enableGA = !IS_DEMO && GA_ID;

const description =
  "Mates, despolvilladores y accesorios del Rincón del Mate, en Villa Sanagasta. Armá tu pedido y coordinalo por WhatsApp.";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: {
    default: `${siteConfig.shopName} | ${siteConfig.name}`,
    template: `%s | ${siteConfig.name}`,
  },
  description,
  alternates: { canonical: `${siteConfig.basePath}/` },
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: siteConfig.name,
    title: `${siteConfig.shopName} de ${siteConfig.name}`,
    description,
    url: `${siteConfig.basePath}/`,
    images: [{ url: `${siteConfig.basePath}/og.png`, width: 1200, height: 630, alt: siteConfig.name }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#EE6A2A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body className="min-h-dvh antialiased">
        <Suspense fallback={null}>
          <AnalyticsPageView />
        </Suspense>
        <Providers>{children}</Providers>
      </body>
      {enableGA && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="gtag-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              
              // Desactivar GA en rutas admin desde la carga inicial
              const isAdmin = window.location.pathname.startsWith('${siteConfig.basePath}/admin');
              if (isAdmin) {
                window['ga-disable-${GA_ID}'] = true;
              }
              
              gtag('config', '${GA_ID}', {
                send_page_view: false
              });
            `}
          </Script>
        </>
      )}
    </html>
  );
}
