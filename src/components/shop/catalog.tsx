"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { useCatalog } from "@/lib/catalog";
import { toUserMessage } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Button, cn } from "@/components/ui/primitives";
import { ProductCard, ProductCardSkeleton } from "./product-card";

function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function Catalog() {
  const { categories, products, isLoading, error, refetch } = useCatalog();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeSlug = searchParams.get("categoria");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const activeCategory = categories.find((c) => c.slug === activeSlug) ?? null;

  const filtered = useMemo(() => {
    const q = normalize(deferredQuery.trim());
    return products
      .filter((p) => !activeCategory || p.category_id === activeCategory.id)
      .filter((p) => !q || normalize(`${p.name} ${p.description ?? ""}`).includes(q))
      .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)); // sin stock al final
  }, [products, activeCategory, deferredQuery]);

  const featured = !activeCategory && !deferredQuery ? products.filter((p) => p.is_featured && p.stock > 0) : [];

  function selectCategory(slug: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (slug) params.set("categoria", slug);
    else params.delete("categoria");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  if (!isSupabaseConfigured()) {
    return (
      <Notice title="Falta conectar la base de datos">
        Completá las variables de Supabase en <code>.env.local</code> (ver README) y volvé a generar el sitio.
      </Notice>
    );
  }

  return (
    <section id="catalogo" aria-labelledby="catalogo-title" className="scroll-mt-16">
      <div className="sticky top-16 z-30 border-b border-line bg-cream/90 py-3 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5">
          <h2 id="catalogo-title" className="sr-only">
            Catálogo
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
              role="toolbar"
              aria-label="Categorías"
            >
              <CategoryChip active={!activeCategory} onClick={() => selectCategory(null)}>
                Todo
              </CategoryChip>
              {categories.map((c) => (
                <CategoryChip key={c.id} active={activeCategory?.id === c.id} onClick={() => selectCategory(c.slug)}>
                  {c.name}
                </CategoryChip>
              ))}
            </div>
            <label className="relative block sm:w-64">
              <span className="sr-only">Buscar productos</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar"
                className="h-10 w-full rounded-full bg-paper px-4 text-sm ring-1 ring-inset ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-orange-ink"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5">
        {error ? (
          <Notice title="No pudimos cargar los productos">
            <p>{toUserMessage(error)}</p>
            <Button variant="secondary" className="mt-4" onClick={() => void refetch()}>
              Reintentar
            </Button>
          </Notice>
        ) : isLoading ? (
          <Grid>
            {Array.from({ length: 8 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </Grid>
        ) : (
          <>
            {featured.length > 0 && (
              <div className="pt-10">
                <p className="eyebrow">Destacados</p>
              <h3 className="mt-1 text-3xl sm:text-4xl">Lo que más sale</h3>
                <Grid>
                  {featured.slice(0, 4).map((p, i) => (
                    <ProductCard key={p.id} product={p} priority={i < 2} />
                  ))}
                </Grid>
              </div>
            )}

            <div className="pt-12">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-3xl sm:text-4xl">{activeCategory?.name ?? "Todo el catálogo"}</h3>
                <p className="tabular text-sm text-muted">
                  {filtered.length} {filtered.length === 1 ? "producto" : "productos"}
                </p>
              </div>
              {activeCategory?.description && (
                <p className="mt-2 max-w-2xl text-muted">{activeCategory.description}</p>
              )}

              {filtered.length === 0 ? (
                <div className="py-16">
                  <p className="text-lg">
                    {deferredQuery
                      ? `No encontramos nada con “${deferredQuery}”.`
                      : "Todavía no hay productos en esta categoría."}
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-4"
                    onClick={() => {
                      setQuery("");
                      selectCategory(null);
                    }}
                  >
                    Ver todo el catálogo
                  </Button>
                </div>
              ) : (
                <Grid>
                  {filtered.map((p, i) => (
                    <ProductCard key={p.id} product={p} priority={featured.length === 0 && i < 2} />
                  ))}
                </Grid>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{children}</div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-10 shrink-0 rounded-full px-4 font-display text-[0.95rem] font-semibold transition-colors",
        active ? "bg-plum text-white" : "bg-paper text-plum ring-1 ring-inset ring-line hover:bg-blush",
      )}
    >
      {children}
    </button>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto my-16 max-w-xl rounded-brand bg-paper p-8 ring-1 ring-line">
      <p className="font-display text-2xl font-bold">{title}</p>
      <div className="mt-2 text-muted">{children}</div>
    </div>
  );
}
