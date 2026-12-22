"use client";

import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useCart } from "@/store/cart";
import { Button, QuantityStepper } from "@/components/ui/primitives";
import { selectItem } from "@/lib/analytics";
import { ProductImage } from "./product-image";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const inCart = useCart((s) => s.items.find((i) => i.productId === product.id));
  const add = useCart((s) => s.add);
  const setQuantity = useCart((s) => s.setQuantity);
  const soldOut = product.stock <= 0;
  const [first, second] = product.product_images;
  const href = `/producto/?p=${encodeURIComponent(product.slug)}`;
  const onSale = product.compare_at_price != null && product.compare_at_price > product.price;

  return (
    <article className={`group flex flex-col overflow-hidden rounded-brand bg-paper transition-shadow hover:shadow-[var(--shadow-brand)] animate-[fadeIn_0.4s_ease-out_forwards] ${
      product.is_featured && !soldOut 
        ? "ring-2 ring-leaf/40" 
        : "ring-1 ring-line"
    }`}>
      <Link 
        href={href} 
        onClick={() => selectItem(product)}
        className="relative block aspect-square overflow-hidden bg-blush-soft"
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
        {soldOut ? (
          <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-3 py-1 font-display text-xs font-semibold text-white">
            Sin stock
          </span>
        ) : onSale ? (
          <span className="absolute left-3 top-3 rounded-full bg-orange px-3 py-1 font-display text-xs font-semibold text-white">
            Oferta
          </span>
        ) : product.is_featured ? (
          <span className="absolute left-3 top-3 rounded-full bg-leaf px-3 py-1 font-display text-xs font-semibold text-white">
            ⭐ Destacado
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="text-lg font-semibold leading-snug">
          <Link 
            href={href} 
            onClick={() => selectItem(product)}
            className="hover:text-orange-ink"
          >
            {product.name}
          </Link>
        </h3>
        <p className="tabular flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-xl font-bold text-orange-ink">{formatPrice(product.price)}</span>
          {onSale && <s className="text-sm text-muted">{formatPrice(product.compare_at_price)}</s>}
        </p>
        <div className="mt-auto pt-3">
          {inCart ? (
            <QuantityStepper
              value={inCart.quantity}
              max={Math.min(product.stock, 50)}
              label={product.name}
              onChange={(q) => setQuantity(product.id, q)}
            />
          ) : (
            <Button
              variant={soldOut ? "secondary" : "primary"}
              size="sm"
              disabled={soldOut}
              onClick={() => add(product)}
              className="w-full"
            >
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
    <div 
      aria-hidden 
      className="overflow-hidden rounded-brand bg-paper ring-1 ring-line opacity-0 animate-[fadeIn_0.3s_ease-in-out_0.15s_forwards]"
    >
      <div className="aspect-square animate-pulse bg-blush-soft" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-blush" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-blush" />
      </div>
    </div>
  );
}
