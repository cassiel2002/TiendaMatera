"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { siteConfig } from "@/lib/config";
import { cartCount, useCart } from "@/store/cart";

export function Header() {
  const count = useCart((s) => cartCount(s.items));
  const open = useCart((s) => s.open);

  return (
    <header className="sticky top-0 z-40 border-b border-arcilla/70 bg-monte/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="group flex items-baseline gap-2" aria-label="Tienda matera, inicio">
          <span className="whitespace-nowrap font-display text-lg font-bold tracking-tight">{siteConfig.name}</span>
          <span className="hidden text-sm text-tierra transition-colors group-hover:text-cuero sm:inline">tienda</span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Principal">
          <a
            href={siteConfig.siteUrl}
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-tierra hover:text-algarrobo sm:block"
          >
            Ir al Rincón
          </a>
          {siteConfig.instagram && (
            <a
              href={`https://instagram.com/${siteConfig.instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-tierra hover:text-algarrobo sm:block"
            >
              Instagram
            </a>
          )}
          <button
            type="button"
            onClick={open}
            className="relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-algarrobo pl-4 pr-3 text-sm font-semibold text-papel transition-colors hover:bg-cuero"
            aria-label={`Ver pedido, ${count} ${count === 1 ? "producto" : "productos"}`}
          >
            Tu pedido
            <span className="relative grid h-6 min-w-6 place-items-center overflow-hidden rounded-full bg-papel px-1.5 text-xs font-bold text-algarrobo tabular">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={count}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                >
                  {count}
                </motion.span>
              </AnimatePresence>
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
}
