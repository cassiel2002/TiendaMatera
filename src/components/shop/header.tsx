"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { siteConfig } from "@/lib/config";
import { cartCount, useCart } from "@/store/cart";
import { LogoIcon } from "./brand-logo";

export function Header() {
  const count = useCart((s) => cartCount(s.items));
  const open = useCart((s) => s.open);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Tienda del Rincón del Mate, inicio">
          <LogoIcon size={40} />
          <span className="leading-tight">
            <span className="block whitespace-nowrap font-display text-lg font-semibold text-plum">
              {siteConfig.name}
            </span>
            <span className="block font-display text-xs font-medium tracking-wide text-pink">Tienda matera</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Principal">
          <a
            href={`${siteConfig.siteUrl}/`}
            className="hidden rounded-full px-3 py-2 font-display text-[0.95rem] font-medium text-ink hover:text-orange-ink md:block"
          >
            Volver a la web
          </a>
          {siteConfig.instagram && (
            <a
              href={`https://instagram.com/${siteConfig.instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full px-3 py-2 font-display text-[0.95rem] font-medium text-ink hover:text-orange-ink md:block"
            >
              Instagram
            </a>
          )}
          <button
            type="button"
            onClick={open}
            className="relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-orange pl-3 pr-2 font-display text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgba(238,106,42,0.6)] transition-colors hover:bg-orange-ink sm:pl-4 sm:text-[0.95rem]"
            aria-label={`Ver pedido, ${count} ${count === 1 ? "producto" : "productos"}`}
          >
            Tu pedido
            <span className="relative grid h-7 min-w-7 place-items-center overflow-hidden rounded-full bg-white px-1.5 text-sm font-bold text-orange-ink tabular">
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
