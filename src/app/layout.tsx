import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka/index.css";
import "@fontsource-variable/nunito/index.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import { siteConfig } from "@/lib/config";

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
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
