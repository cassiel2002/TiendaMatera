// Genera la demo estática en out-demo/: sin Supabase, con datos de prueba en memoria.
// Uso: pnpm build:demo
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import path from "node:path";

// Ejecutamos el CLI de Next con node directamente: funciona igual con pnpm, npm o yarn.
const nextBin = path.join(import.meta.dirname, "..", "node_modules", "next", "dist", "bin", "next");

rmSync("out-demo", { recursive: true, force: true });
const env = {
  ...process.env,
  NEXT_PUBLIC_DEMO: "1",
  NEXT_PUBLIC_BASE_PATH: "",
  NEXT_PUBLIC_WHATSAPP_NUMBER: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5493800000000",
  NEXT_PUBLIC_INSTAGRAM: process.env.NEXT_PUBLIC_INSTAGRAM || "rinconmate.ok",
};
const r = spawnSync(process.execPath, [nextBin, "build"], { stdio: "inherit", env });
if (r.status !== 0) process.exit(r.status ?? 1);
cpSync("demo-assets", "out-demo/demo", { recursive: true });
console.log("Demo lista en out-demo/");
