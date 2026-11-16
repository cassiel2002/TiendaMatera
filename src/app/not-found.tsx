import Link from "next/link";
import { buttonClass } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5">
      <p className="font-display text-6xl font-extrabold">Acá no hay nada</p>
      <p className="mt-3 text-tierra">La página que buscás no existe o se movió.</p>
      <Link href="/" className={buttonClass("primary", "lg", "mt-8 self-start")}>
        Ir a la tienda
      </Link>
    </main>
  );
}
