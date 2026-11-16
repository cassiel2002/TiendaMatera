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
  basePath: basePath || undefined,
  trailingSlash: true, // genera carpeta/index.html: Apache lo sirve sin reglas extra
  images: { unoptimized: true }, // no hay servidor de imágenes en un hosting estático
  poweredByHeader: false,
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
