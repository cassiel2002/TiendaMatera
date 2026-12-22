"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useCategories, useProduct } from "@/lib/catalog";
import { siteConfig } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { whatsappUrl } from "@/lib/whatsapp";
import { useCart } from "@/store/cart";
import { Button, buttonClass, cn, QuantityStepper } from "@/components/ui/primitives";
import { viewItem } from "@/lib/analytics";
import { ProductImage } from "./product-image";

export function ProductDetail() {
  const slug = useSearchParams().get("p");
  const { data: product, isLoading, error } = useProduct(slug);
  const { data: categories } = useCategories();
  const add = useCart((s) => s.add);
  const openCart = useCart((s) => s.open);
  const inCart = useCart((s) => s.items.find((i) => i.productId === product?.id)?.quantity ?? 0);
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);

  useEffect(() => {
    if (product) {
      document.title = `${product.name} | ${siteConfig.shopName} ${siteConfig.name}`;
      viewItem(product);
    }
  }, [product]);

  if (!slug || (!isLoading && !error && !product)) {
    return (
      <Shell>
        <p className="font-display text-3xl font-bold">No encontramos este producto</p>
        <p className="mt-2 text-muted">Puede que ya no esté a la venta.</p>
        <Link href="/" className={buttonClass("secondary", "md", "mt-6")}>
          Ver el catálogo
        </Link>
      </Shell>
    );
  }
  if (error) {
    return (
      <Shell>
        <p className="font-display text-3xl font-bold">No pudimos cargar el producto</p>
        <p className="mt-2 text-muted">{toUserMessage(error)}</p>
      </Shell>
    );
  }
  if (isLoading || !product) {
    return (
      <Shell>
        <div className="grid gap-10 md:grid-cols-2" aria-busy>
          <div className="aspect-square animate-pulse rounded-brand bg-blush-soft" />
          <div className="space-y-4">
            <div className="h-10 w-3/4 animate-pulse rounded bg-blush" />
            <div className="h-8 w-1/3 animate-pulse rounded bg-blush" />
          </div>
        </div>
      </Shell>
    );
  }

  const images = product.product_images;
  const current = images[imageIndex] ?? images[0];
  const category = categories?.find((c) => c.id === product.category_id);
  const available = Math.max(0, Math.min(product.stock, 50) - inCart);
  const soldOut = product.stock <= 0;
  const productUrl = `${siteConfig.siteUrl}${siteConfig.basePath}/producto/?p=${product.slug}`;

  return (
    <Shell>
      <nav aria-label="Ruta" className="mb-6 text-sm text-muted">
        <Link href="/" className="hover:text-ink">
          Catálogo
        </Link>
        {category && (
          <>
            <span className="px-2" aria-hidden>
              /
            </span>
            <Link href={`/?categoria=${category.slug}`} className="hover:text-ink">
              {category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-14">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-brand bg-blush-soft ring-1 ring-line">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current?.id ?? "empty"}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <ProductImage
                  path={current?.path}
                  alt={current?.alt || product.name}
                  sizes="(min-width: 768px) 55vw, 100vw"
                  priority
                />
              </motion.div>
            </AnimatePresence>
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto" role="tablist" aria-label="Fotos del producto">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  role="tab"
                  aria-selected={i === imageIndex}
                  aria-label={`Foto ${i + 1} de ${images.length}`}
                  onClick={() => setImageIndex(i)}
                  className={cn(
                    "relative size-20 shrink-0 overflow-hidden rounded-xl bg-blush ring-2 transition",
                    i === imageIndex ? "ring-orange-ink" : "ring-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <ProductImage path={img.path} alt="" sizes="80px" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="md:pt-4">
          {category && <p className="eyebrow">{category.name}</p>}
          <h1 className="mt-2 text-4xl sm:text-5xl">{product.name}</h1>
          <p className="tabular mt-4 flex items-baseline gap-3">
            <span className="font-display text-3xl font-bold text-orange-ink">{formatPrice(product.price)}</span>
            {product.compare_at_price && <s className="text-muted">{formatPrice(product.compare_at_price)}</s>}
          </p>
          <p className="mt-2 text-sm text-muted">
            {soldOut
              ? "Sin stock por ahora. Escribinos y te avisamos cuando vuelva."
              : "Disponible"}
          </p>

          {product.description && (
            <div className="mt-6 max-w-prose whitespace-pre-line text-lg leading-relaxed">{product.description}</div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!soldOut && available > 0 && (
              <QuantityStepper value={qty} min={1} max={available} label={product.name} onChange={(q) => setQty(Math.max(1, q))} />
            )}
            <Button
              size="lg"
              disabled={soldOut || available === 0}
              onClick={() => {
                add(product, qty);
                setQty(1);
                openCart();
              }}
            >
              {soldOut ? "Sin stock" : available === 0 ? "Ya tenés todo el stock en el pedido" : "Agregar al pedido"}
            </Button>
          </div>
          {inCart > 0 && (
            <p className="mt-3 text-sm text-muted">
              Tenés {inCart} en el pedido.{" "}
              <button type="button" onClick={openCart} className="font-semibold text-ink underline underline-offset-4">
                Ver pedido
              </button>
            </p>
          )}

          <p className="mt-6 text-sm text-muted">
            💳 Efectivo/Transferencia: precio de lista • Tarjeta: +10%
          </p>

          <a
            href={whatsappUrl(`¡Hola! Tengo una consulta sobre "${product.name}": ${productUrl}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block font-display font-semibold text-leaf underline underline-offset-4 hover:text-ink"
          >
            Consultar por WhatsApp
          </a>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-6xl px-5 pt-8 sm:pt-12">{children}</div>;
}
