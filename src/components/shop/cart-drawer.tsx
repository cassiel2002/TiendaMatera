"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useLenis } from "lenis/react";
import { useEffect, useRef } from "react";
import { formatPrice } from "@/lib/format";
import { cartSubtotal, useCart } from "@/store/cart";
import { buttonClass, QuantityStepper } from "@/components/ui/primitives";
import { viewCart } from "@/lib/analytics";
import { ProductImage } from "./product-image";

export function CartDrawer() {
  const { items, isOpen, close, setQuantity, remove } = useCart();
  const subtotal = cartSubtotal(items);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!isOpen) return;
    
    // Track view_cart cuando se abre el drawer con items
    if (items.length > 0) {
      viewCart(items);
    }
    
    const previouslyFocused = document.activeElement as HTMLElement | null;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      lenis?.start();
      previouslyFocused?.focus?.();
    };
  }, [isOpen, close, lenis, items]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-plum/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-cream shadow-[-24px_0_60px_-30px_rgba(42,28,18,0.5)]"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 id="cart-title" className="text-2xl font-bold">
                Tu pedido
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-blush"
              >
                Cerrar
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-start justify-center gap-4 px-6">
                <p className="text-lg">Todavía no agregaste nada.</p>
                <p className="text-muted">Elegí lo que te guste del catálogo y armamos el pedido por WhatsApp.</p>
                <button type="button" onClick={close} className={buttonClass("secondary")}>
                  Seguir mirando
                </button>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-line overflow-y-auto px-5" data-lenis-prevent>
                  {items.map((item) => (
                    <li key={item.productId} className="flex gap-4 py-4">
                      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-blush">
                        <ProductImage path={item.imagePath} alt={item.name} sizes="80px" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-semibold leading-snug">{item.name}</p>
                          <p className="tabular shrink-0 font-semibold">{formatPrice(item.price * item.quantity)}</p>
                        </div>
                        <div className="flex items-center justify-between">
                          <QuantityStepper
                            size="sm"
                            value={item.quantity}
                            max={Math.min(item.stock, 50)}
                            label={item.name}
                            onChange={(q) => setQuantity(item.productId, q)}
                          />
                          <button
                            type="button"
                            onClick={() => remove(item.productId)}
                            className="text-sm text-muted underline-offset-4 hover:text-alerta hover:underline"
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-line bg-paper px-5 py-5">
                  <div className="mb-4 flex items-baseline justify-between">
                    <span className="text-muted">Subtotal</span>
                    <span className="tabular font-display text-2xl font-bold">{formatPrice(subtotal)}</span>
                  </div>
                  <Link href="/carrito" onClick={close} className={buttonClass("primary", "lg", "w-full")}>
                    Completar pedido
                  </Link>
                  <p className="mt-3 text-center text-sm text-muted">
                    No se cobra nada acá: el pedido se confirma por WhatsApp.
                  </p>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
