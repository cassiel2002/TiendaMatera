"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAdminCategories, useAdminProducts, useToggleProduct } from "@/lib/admin";
import { LOW_STOCK_THRESHOLD } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { buttonClass, cn, Input, Spinner } from "@/components/ui/primitives";
import { ProductImage } from "@/components/shop/product-image";
import { PageTitle } from "./admin-gate";
import { toast } from "./toaster";

export function Products() {
  const { data: products, isLoading, error } = useAdminProducts();
  const { data: categories } = useAdminCategories();
  const toggle = useToggleProduct();
  const [search, setSearch] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);

  const categoryName = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c.name])), [categories]);

  const filtered = (products ?? []).filter((p) => {
    const q = search.trim().toLowerCase();
    if (q && !p.name.toLowerCase().includes(q) && !p.sku?.toLowerCase().includes(q)) return false;
    if (onlyLow && p.stock > LOW_STOCK_THRESHOLD) return false;
    return true;
  });

  function toggleActive(id: string, is_active: boolean) {
    toggle.mutate(
      { id, patch: { is_active } },
      {
        onSuccess: () => toast.ok(is_active ? "Producto visible en la tienda." : "Producto oculto."),
        onError: (e) => toast.error(toUserMessage(e)),
      },
    );
  }

  return (
    <>
      <PageTitle title="Productos">
        <Link href="/admin/productos/editar/" className={buttonClass("primary")}>
          Nuevo producto
        </Link>
      </PageTitle>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <label className="w-full max-w-xs">
          <span className="sr-only">Buscar</span>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre o SKU" />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="size-5 accent-yerba" />
          Sólo poco stock
        </label>
      </div>

      {error ? (
        <p className="text-alerta">{toUserMessage(error)}</p>
      ) : isLoading ? (
        <Spinner className="size-6" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-papel p-8 ring-1 ring-arcilla">
          <p className="font-semibold">{products?.length ? "Ningún producto coincide." : "Todavía no cargaste productos."}</p>
          {!products?.length && (
            <Link href="/admin/productos/editar/" className={buttonClass("primary", "md", "mt-4")}>
              Cargar el primero
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-papel ring-1 ring-arcilla">
          <table className="tabular w-full min-w-[44rem] text-sm">
            <thead className="text-left text-tierra">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">Categoría</th>
                <th className="px-4 py-3 text-right font-medium">Precio</th>
                <th className="px-4 py-3 text-right font-medium">Costo</th>
                <th className="px-4 py-3 text-right font-medium">Stock</th>
                <th className="px-4 py-3 font-medium">En la tienda</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-t border-arcilla">
                  <td className="px-4 py-3">
                    <Link href={`/admin/productos/editar/?id=${p.id}`} className="flex items-center gap-3 font-semibold hover:text-cuero">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-arcilla-claro">
                        <ProductImage path={p.product_images[0]?.path} alt="" sizes="44px" />
                      </span>
                      <span>
                        {p.name}
                        {p.is_featured && <span className="ml-2 text-xs font-medium text-cuero">destacado</span>}
                        {p.product_images.length === 0 && <span className="block text-xs font-normal text-alerta">Sin fotos</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-tierra">{(p.category_id && categoryName.get(p.category_id)) || "—"}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(p.price)}</td>
                  <td className="px-4 py-3 text-right text-tierra">
                    {p.product_costs ? formatPrice(p.product_costs.unit_cost) : "—"}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-3 text-right font-semibold",
                      p.stock === 0 ? "text-alerta" : p.stock <= LOW_STOCK_THRESHOLD && "text-cuero",
                    )}
                  >
                    {p.stock}
                  </td>
                  <td className="px-4 py-3">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={p.is_active}
                        onChange={(e) => toggleActive(p.id, e.target.checked)}
                        className="size-5 accent-yerba"
                        aria-label={`Mostrar ${p.name} en la tienda`}
                      />
                      <span className="text-tierra">{p.is_active ? "Visible" : "Oculto"}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
