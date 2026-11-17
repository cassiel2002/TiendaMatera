import Link from "next/link";
import { IS_DEMO } from "@/lib/supabase";

/** Aviso visible sólo en la demo (npm run build:demo). */
export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <div className="bg-plum px-5 py-2 text-center text-sm text-white">
      Demo con productos de prueba: los pedidos no se envían de verdad.{" "}
      <Link href="/admin/" className="font-semibold underline underline-offset-4">
        Ver el panel
      </Link>
    </div>
  );
}
