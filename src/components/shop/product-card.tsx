"use client";

import Link from "next/link";
import { LOW_STOCK_THRESHOLD } from "@/lib/config";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useCart } from "@/store/cart";
import { Button, QuantityStepper } from "@/components/ui/primitives";
import { ProductImage } from "./product-image";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const inCart = useCart((s) => s.items.find((i) => i.productId === product.id));
  const add = useCart((s) => s.add);
  const setQuantity = useCart((s) => s.setQuantity);
  const soldOut = product.stock <= 0;
  const [first, second] = product.product_images;
  const href = `/producto/?p=${encodeURIComponent(product.slug)}`;

  return (
    <article className="group flex flex-col">
      <Link
        href={href}
        className="relative block aspect-[4/5] overflow-hidden rounded-[var(--radius-foto)] bg-arcilla-claro"
      >
        <ProductImage
          path={first?.path}
          alt={first?.alt || product.name}
          sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
          priority={priority}
        />
        {second && (
          <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
            <ProductImage path={second.path} alt="" sizes="(min-width: 1024px) 280px, 50vw" />
          </div>
        )}
        {soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-algarrobo px-3 py-1 text-xs font-semibold text-papel">
            Sin stock
          </span>
        )}
      </Link>

      <div className="mt-3 flex flex-1 flex-col gap-1">
        <h3 className="font-sans text-base font-semibold leading-snug tracking-normal">
          <Link href={href} className="hover:text-cuero">
            {product.name}
          </Link>
        </h3>
        <p className="tabular flex items-baseline gap-2">
          <span className="font-display text-xl font-bold text-cuero">{formatPrice(product.price)}</span>
          {product.compare_at_price && (
            <s className="text-sm text-tierra">{formatPrice(product.compare_at_price)}</s>
          )}
        </p>
        {!soldOut && product.stock <= LOW_STOCK_THRESHOLD && (
          <p className="text-sm text-tierra">
            {product.stock === 1 ? "Queda 1" : `Quedan ${product.stock}`}
          </p>
        )}
        <div className="mt-auto pt-3">
          {inCart ? (
            <QuantityStepper
              value={inCart.quantity}
              max={Math.min(product.stock, 50)}
              label={product.name}
              onChange={(q) => setQuantity(product.id, q)}
            />
          ) : (
            <Button variant="secondary" size="sm" disabled={soldOut} onClick={() => add(product)} className="w-full sm:w-auto">
              {soldOut ? "Sin stock" : "Agregar"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="aspect-[4/5] animate-pulse rounded-[var(--radius-foto)] bg-arcilla-claro" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-arcilla-claro" />
      <div className="h-5 w-1/3 animate-pulse rounded bg-arcilla-claro" />
    </div>
  );
}
