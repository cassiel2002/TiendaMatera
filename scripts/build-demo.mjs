// Genera la demo estática en out-demo/: sin Supabase, con datos de prueba en memoria.
// Uso: npm run build:demo
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";

rmSync("out-demo", { recursive: true, force: true });
const env = {
  ...process.env,
  NEXT_PUBLIC_DEMO: "1",
  NEXT_PUBLIC_BASE_PATH: "",
  NEXT_PUBLIC_WHATSAPP_NUMBER: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5493800000000",
  NEXT_PUBLIC_INSTAGRAM: process.env.NEXT_PUBLIC_INSTAGRAM || "rinconmate.ok",
};
const r = spawnSync("npx", ["next", "build"], { stdio: "inherit", env, shell: process.platform === "win32" });
if (r.status !== 0) process.exit(r.status ?? 1);
cpSync("demo-assets", "out-demo/demo", { recursive: true });
console.log("Demo lista en out-demo/");
