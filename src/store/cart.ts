"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Product } from "@/lib/types";
import { addToCart, removeFromCart } from "@/lib/analytics";

export const MAX_QTY_PER_ITEM = 50; // mismo límite que create_order

/**
 * localStorage si está disponible; si no (navegación privada, iframes con
 * sandbox, prerender), memoria: el carrito funciona igual, sólo que no se guarda.
 */
function safeStorage(): StateStorage {
  try {
    const s = window.localStorage;
    s.setItem("__rdm", "1");
    s.removeItem("__rdm");
    return s;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  /** Precio mostrado. El total real lo calcula la base al crear el pedido. */
  price: number;
  imagePath: string | null;
  quantity: number;
  stock: number;
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  open: () => void;
  close: () => void;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /** Actualiza precios y stock con el catálogo vigente. Devuelve qué cambió. */
  syncWithCatalog: (products: Product[]) => { removed: string[]; adjusted: string[]; repriced: string[] };
}

const clampQty = (qty: number, stock: number) =>
  Math.max(0, Math.min(Math.floor(qty), stock, MAX_QTY_PER_ITEM));

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),

      add: (product, quantity = 1) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === product.id);
          const nextQty = clampQty((existing?.quantity ?? 0) + quantity, product.stock);
          if (nextQty === 0) return state;
          
          const item: CartItem = {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            price: Number(product.price),
            imagePath: product.product_images[0]?.path ?? null,
            quantity: nextQty,
            stock: product.stock,
          };
          
          // Track el delta que se agregó
          const actualAdded = existing ? nextQty - existing.quantity : nextQty;
          if (actualAdded > 0) {
            addToCart(product, actualAdded);
          }
          
          return {
            items: existing
              ? state.items.map((i) => (i.productId === product.id ? item : i))
              : [...state.items, item],
          };
        }),

      setQuantity: (productId, quantity) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === productId);
          if (!existing) return state;
          
          const newQty = clampQty(quantity, existing.stock);
          const delta = newQty - existing.quantity;
          
          // Track el cambio
          if (delta > 0) {
            // Se agregó cantidad
            addToCart(
              {
                slug: existing.slug,
                name: existing.name,
                price: existing.price,
              },
              delta
            );
          } else if (delta < 0) {
            // Se quitó cantidad
            removeFromCart(existing.productId, existing.name, existing.price, Math.abs(delta));
          }
          
          return {
            items: state.items
              .map((i) => (i.productId === productId ? { ...i, quantity: newQty } : i))
              .filter((i) => i.quantity > 0),
          };
        }),

      remove: (productId) => 
        set((state) => {
          const item = state.items.find((i) => i.productId === productId);
          if (item) {
            removeFromCart(item.productId, item.name, item.price, item.quantity);
          }
          return { items: state.items.filter((i) => i.productId !== productId) };
        }),

      clear: () => set({ items: [] }),

      syncWithCatalog: (products) => {
        const byId = new Map(products.map((p) => [p.id, p]));
        const removed: string[] = [];
        const adjusted: string[] = [];
        const repriced: string[] = [];
        const next: CartItem[] = [];
        for (const item of get().items) {
          const p = byId.get(item.productId);
          if (!p || p.stock <= 0) {
            removed.push(item.name);
            continue;
          }
          const quantity = clampQty(item.quantity, p.stock);
          if (quantity !== item.quantity) adjusted.push(p.name);
          if (Number(p.price) !== item.price) repriced.push(p.name);
          next.push({
            ...item,
            name: p.name,
            slug: p.slug,
            price: Number(p.price),
            stock: p.stock,
            imagePath: p.product_images[0]?.path ?? null,
            quantity,
          });
        }
        set({ items: next });
        return { removed, adjusted, repriced };
      },
    }),
    {
      name: "rdm-cart-v1",
      storage: createJSONStorage(safeStorage),
      partialize: (state) => ({ items: state.items }),
      skipHydration: true, // se rehidrata en el cliente (evita diferencias con el HTML estático)
    },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const cartSubtotal = (items: CartItem[]) => items.reduce((n, i) => n + i.price * i.quantity, 0);

/** Resuelve cuando el carrito ya se leyó de localStorage. */
export function whenCartHydrated(): Promise<void> {
  if (useCart.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useCart.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}
