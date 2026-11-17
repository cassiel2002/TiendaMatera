import type { NextConfig } from "next";

/**
 * Export estático: `npm run build` genera la carpeta `out/`, que se sube a
 * Hostinger dentro de `public_html/productos/`.
 *
 * Si algún día pasan a una Web App de Node en Hostinger, se puede quitar
 * `output: "export"` y la app sigue funcionando igual.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/productos";

const nextConfig: NextConfig = {
  output: "export",
  // La demo se genera aparte (npm run build:demo) para no pisar la carpeta out/
  distDir: process.env.NEXT_PUBLIC_DEMO === "1" ? "out-demo" : undefined,
  basePath: basePath || undefined,
  trailingSlash: true, // genera carpeta/index.html: Apache lo sirve sin reglas extra
  images: { unoptimized: true }, // no hay servidor de imágenes en un hosting estático
  poweredByHeader: false,
  // Fijamos el valor para que Next lo reemplace en el build y descarte el código de la demo.
  env: { NEXT_PUBLIC_DEMO: process.env.NEXT_PUBLIC_DEMO === "1" ? "1" : "0" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
