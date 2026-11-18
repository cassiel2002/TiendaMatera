// Genera demo-page/index.html: la demo completa en UN solo archivo HTML
// (JS, CSS e imágenes adentro). Uso: pnpm build:demo-page
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "demo-page");
mkdirSync(outDir, { recursive: true });

const env = {
  NEXT_PUBLIC_DEMO: "1",
  NEXT_PUBLIC_BASE_PATH: "",
  NEXT_PUBLIC_WHATSAPP_NUMBER: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5493800000000",
  NEXT_PUBLIC_INSTAGRAM: process.env.NEXT_PUBLIC_INSTAGRAM || "rinconmate.ok",
  NEXT_PUBLIC_SITE_URL: "https://rinconmate.com.ar",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
};

const js = await build({
  entryPoints: [path.join(root, "src/demo-page/main.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  loader: { ".webp": "dataurl", ".png": "dataurl" },
  alias: {
    "@": path.join(root, "src"),
    "next/link": path.join(root, "src/demo-page/shims/next-link.tsx"),
    "next/navigation": path.join(root, "src/demo-page/shims/next-navigation.ts"),
    "next/image": path.join(root, "src/demo-page/shims/next-image.tsx"),
  },
  define: {
    "process.env.NODE_ENV": '"production"',
    ...Object.fromEntries(Object.entries(env).map(([k, v]) => [`process.env.${k}`, JSON.stringify(v)])),
  },
  logLevel: "error",
});

const cssFile = path.join(outDir, ".styles.css");
// CLI de Tailwind ejecutado con node directamente (independiente del gestor de paquetes)
const tailwindBin = path.join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs");
execFileSync(process.execPath, [tailwindBin, "-i", "src/app/globals.css", "-o", cssFile, "--minify"], {
  cwd: root,
  stdio: "inherit",
});
const css = readFileSync(cssFile, "utf8");

// Fuentes embebidas (sólo el set latino: alcanza para español)
const font = (pkg, file) =>
  readFileSync(path.join(root, "node_modules/@fontsource-variable", pkg, "files", file)).toString("base64");
const fonts = `
@font-face{font-family:"Fredoka Variable";font-style:normal;font-display:swap;font-weight:300 700;src:url(data:font/woff2;base64,${font("fredoka", "fredoka-latin-wght-normal.woff2")}) format("woff2-variations")}
@font-face{font-family:"Nunito Variable";font-style:normal;font-display:swap;font-weight:200 1000;src:url(data:font/woff2;base64,${font("nunito", "nunito-latin-wght-normal.woff2")}) format("woff2-variations")}`;

const script = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tienda matera — El Rincón del Mate (demo)</title>
<style>${fonts}
${css}</style>
</head>
<body class="min-h-dvh antialiased">
<div id="root"></div>
<script>${script}</script>
</body>
</html>
`;
writeFileSync(path.join(outDir, "index.html"), html);
console.log(`demo-page/index.html (${(html.length / 1024).toFixed(0)} KB)`);
