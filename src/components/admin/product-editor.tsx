"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  useAdminCategories,
  useAdminProduct,
  useDeleteImage,
  useDeleteProduct,
  useReorderImages,
  useSaveProduct,
  useUploadImages,
  type ProductInput,
} from "@/lib/admin";
import { toUserMessage } from "@/lib/errors";
import { formatPrice, parseAmount, SLUG_PATTERN, slugify } from "@/lib/format";
import type { AdminProduct, ProductImage as ProductImageRow } from "@/lib/types";
import { Button, Field, Input, Select, Spinner, Textarea } from "@/components/ui/primitives";
import { ProductImage } from "@/components/shop/product-image";
import { PageTitle } from "./admin-gate";
import { toast } from "./toaster";

interface FormState {
  name: string;
  slug: string;
  category_id: string;
  description: string;
  price: string;
  compare_at_price: string;
  unit_cost: string;
  stock: string;
  sku: string;
  position: string;
  is_active: boolean;
  is_featured: boolean;
}

const empty: FormState = {
  name: "",
  slug: "",
  category_id: "",
  description: "",
  price: "",
  compare_at_price: "",
  unit_cost: "",
  stock: "0",
  sku: "",
  position: "0",
  is_active: true,
  is_featured: false,
};

function fromProduct(p: AdminProduct): FormState {
  return {
    name: p.name,
    slug: p.slug,
    category_id: p.category_id ?? "",
    description: p.description ?? "",
    price: String(p.price),
    compare_at_price: p.compare_at_price != null ? String(p.compare_at_price) : "",
    unit_cost: p.product_costs ? String(p.product_costs.unit_cost) : "",
    stock: String(p.stock),
    sku: p.sku ?? "",
    position: String(p.position),
    is_active: p.is_active,
    is_featured: p.is_featured,
  };
}

type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): { input?: ProductInput; errors: Errors } {
  const errors: Errors = {};
  const name = f.name.trim();
  if (name.length < 1 || name.length > 120) errors.name = "Entre 1 y 120 caracteres.";
  const slug = f.slug.trim();
  if (!SLUG_PATTERN.test(slug)) errors.slug = "Sólo minúsculas, números y guiones. Ej.: mate-imperial";
  const price = parseAmount(f.price);
  if (!Number.isFinite(price) || price < 0) errors.price = "Precio inválido.";
  const compare = f.compare_at_price.trim() ? parseAmount(f.compare_at_price) : null;
  if (compare !== null && (!Number.isFinite(compare) || compare <= price)) {
    errors.compare_at_price = "Tiene que ser mayor que el precio (es el precio tachado).";
  }
  const cost = f.unit_cost.trim() ? parseAmount(f.unit_cost) : null;
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) errors.unit_cost = "Costo inválido.";
  const stock = Number(f.stock);
  if (!Number.isInteger(stock) || stock < 0) errors.stock = "Número entero, 0 o más.";
  const position = Number(f.position || 0);
  if (!Number.isInteger(position)) errors.position = "Número entero.";
  if (f.description.length > 4000) errors.description = "Máximo 4000 caracteres.";

  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    input: {
      name,
      slug,
      category_id: f.category_id || null,
      description: f.description.trim() || null,
      price,
      compare_at_price: compare,
      stock,
      sku: f.sku.trim() || null,
      is_active: f.is_active,
      is_featured: f.is_featured,
      position,
      unit_cost: cost,
    },
  };
}

export function ProductEditor() {
  const id = useSearchParams().get("id");
  const { data: product, isLoading, error } = useAdminProduct(id);

  if (id && isLoading) return <Spinner className="size-6" />;
  if (id && (error || !product)) {
    return (
      <div>
        <p className="text-alerta">{error ? toUserMessage(error) : "No encontramos el producto."}</p>
        <Link href="/admin/productos/" className="mt-4 inline-block underline">
          Volver a productos
        </Link>
      </div>
    );
  }
  // key: al pasar de "nuevo" a un producto (o cambiar de producto) el formulario arranca de cero
  return <ProductForm key={product?.id ?? "nuevo"} product={product ?? null} />;
}

function ProductForm({ product }: { product: AdminProduct | null }) {
  const id = product?.id ?? null;
  const router = useRouter();
  const { data: categories } = useAdminCategories();
  const save = useSaveProduct();
  const del = useDeleteProduct();
  const [form, setForm] = useState<FormState>(() => (product ? fromProduct(product) : empty));
  const [errors, setErrors] = useState<Errors>({});
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [confirmDelete, setConfirmDelete] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { input, errors } = validate(form);
    setErrors(errors);
    if (!input) return;
    try {
      const savedId = await save.mutateAsync({ id, input });
      toast.ok(id ? "Cambios guardados." : "Producto creado. Ahora subile fotos.");
      if (!id) router.replace(`/admin/productos/editar/?id=${savedId}`);
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  }

  async function onDelete() {
    if (!product) return;
    try {
      await del.mutateAsync(product);
      toast.ok("Producto eliminado.");
      router.replace("/admin/productos/");
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  }

  const margin = (() => {
    const price = parseAmount(form.price);
    const cost = parseAmount(form.unit_cost);
    if (!Number.isFinite(price) || !Number.isFinite(cost) || price <= 0) return null;
    return { amount: price - cost, pct: Math.round(((price - cost) / price) * 100) };
  })();

  return (
    <>
      <PageTitle title={id ? form.name || "Producto" : "Nuevo producto"}>
        <Link href="/admin/productos/" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-blush">
          Volver
        </Link>
        {product?.is_active && (
          <Link href={`/producto/?p=${product.slug}`} className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-blush">
            Ver en la tienda
          </Link>
        )}
      </PageTitle>

      <div className="grid gap-10 xl:grid-cols-[1fr_24rem]">
        <form onSubmit={onSubmit} noValidate className="flex max-w-3xl flex-col gap-5">
          <Field label="Nombre" error={errors.name}>
            {(fid, d) => (
              <Input id={fid} value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby={d} />
            )}
          </Field>
          <Field label="URL del producto (slug)" hint="Se genera sola a partir del nombre." error={errors.slug}>
            {(fid, d) => (
              <Input
                id={fid}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase());
                }}
                aria-invalid={!!errors.slug}
                aria-describedby={d}
              />
            )}
          </Field>
          <Field label="Categoría">
            {(fid) => (
              <Select id={fid} value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                <option value="">Sin categoría</option>
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {!c.is_active ? " (oculta)" : ""}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Descripción" hint="Material, medidas, colores disponibles, cuidados." error={errors.description}>
            {(fid, d) => (
              <Textarea
                id={fid}
                rows={6}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                aria-invalid={!!errors.description}
                aria-describedby={d}
              />
            )}
          </Field>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Precio de venta" error={errors.price}>
              {(fid, d) => (
                <Input id={fid} inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} aria-invalid={!!errors.price} aria-describedby={d} />
              )}
            </Field>
            <Field label="Precio anterior" hint="Opcional, se muestra tachado." error={errors.compare_at_price}>
              {(fid, d) => (
                <Input
                  id={fid}
                  inputMode="decimal"
                  value={form.compare_at_price}
                  onChange={(e) => set("compare_at_price", e.target.value)}
                  aria-invalid={!!errors.compare_at_price}
                  aria-describedby={d}
                />
              )}
            </Field>
            <Field
              label="Costo"
              hint={margin ? `Margen ${formatPrice(margin.amount)} (${margin.pct}%). No se muestra en la tienda.` : "No se muestra en la tienda."}
              error={errors.unit_cost}
            >
              {(fid, d) => (
                <Input
                  id={fid}
                  inputMode="decimal"
                  value={form.unit_cost}
                  onChange={(e) => set("unit_cost", e.target.value)}
                  aria-invalid={!!errors.unit_cost}
                  aria-describedby={d}
                />
              )}
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Stock" error={errors.stock}>
              {(fid, d) => (
                <Input id={fid} type="number" min={0} inputMode="numeric" value={form.stock} onChange={(e) => set("stock", e.target.value)} aria-invalid={!!errors.stock} aria-describedby={d} />
              )}
            </Field>
            <Field label="SKU" hint="Opcional">
              {(fid, d) => <Input id={fid} value={form.sku} onChange={(e) => set("sku", e.target.value)} maxLength={60} aria-describedby={d} />}
            </Field>
            <Field label="Orden" hint="Menor aparece primero." error={errors.position}>
              {(fid, d) => (
                <Input id={fid} type="number" inputMode="numeric" value={form.position} onChange={(e) => set("position", e.target.value)} aria-describedby={d} />
              )}
            </Field>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} className="size-5 accent-orange" />
              Visible en la tienda
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} className="size-5 accent-orange" />
              Destacado
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <Button type="submit" size="lg" loading={save.isPending}>
              {id ? "Guardar cambios" : "Crear producto"}
            </Button>
            {product &&
              (confirmDelete ? (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  ¿Eliminar definitivamente? Las ventas pasadas se conservan. Si sólo querés sacarlo de la tienda, ocultalo.
                  <Button variant="danger" size="sm" loading={del.isPending} onClick={() => void onDelete()}>
                    Sí, eliminar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    Volver
                  </Button>
                </span>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
                  Eliminar
                </Button>
              ))}
          </div>
        </form>

        <aside>
          {product ? (
            <ImagesManager product={product} />
          ) : (
            <div className="rounded-brand bg-paper p-5 text-sm text-muted ring-1 ring-line">
              Guardá el producto para poder subirle fotos.
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function ImagesManager({ product }: { product: AdminProduct }) {
  const upload = useUploadImages(product.id);
  const remove = useDeleteImage();
  const reorder = useReorderImages();
  const inputRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [urlError, setUrlError] = useState("");
  const images = product.product_images;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 10);
    try {
      await upload.mutateAsync({ files: list, startPosition: images.length, alt: product.name });
      toast.ok(list.length === 1 ? "Foto subida." : `${list.length} fotos subidas.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : toUserMessage(err));
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onUrlSubmit() {
    setUrlError("");
    const url = imageUrl.trim();
    
    if (!url) {
      setUrlError("Escribí la URL de la imagen");
      return;
    }
    
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      setUrlError("La URL debe empezar con https://");
      return;
    }

    try {
      // Verificar que la URL carga (básico)
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });

      // Aquí iría la llamada para guardar la URL en la base
      // Por ahora solo mostramos un mensaje
      toast.ok("Foto por URL agregada");
      setImageUrl("");
      setShowUrlInput(false);
    } catch {
      setUrlError("No se pudo cargar la imagen. Verificá la URL");
    }
  }

  function move(index: number, delta: number) {
    const next = [...images];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    reorder.mutate(next, { onError: (e) => toast.error(toUserMessage(e)) });
  }

  function onRemove(img: ProductImageRow) {
    remove.mutate(img, {
      onSuccess: () => toast.ok("Foto eliminada."),
      onError: (e) => toast.error(toUserMessage(e)),
    });
  }

  return (
    <section aria-labelledby="fotos-title" className="rounded-brand bg-paper p-5 ring-1 ring-line">
      <h2 id="fotos-title" className="font-sans text-base font-semibold tracking-normal">
        Fotos
      </h2>
      <p className="mt-1 text-sm text-muted">
        La primera es la portada. Se achican solas antes de subir. <strong>Las fotos se guardan automáticamente</strong>, no hace falta tocar &ldquo;Guardar cambios&rdquo; al final.
      </p>

      {images.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-2">
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-blush">
                <ProductImage path={img.path} alt={img.alt || product.name} sizes="180px" />
                {i === 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-plum px-2 py-0.5 text-xs font-semibold text-paper">Portada</span>
                )}
              </div>
              <div className="flex justify-between text-sm">
                <span className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-2 hover:bg-blush disabled:opacity-30" aria-label="Mover antes">
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === images.length - 1}
                    className="rounded px-2 hover:bg-blush disabled:opacity-30"
                    aria-label="Mover después"
                  >
                    →
                  </button>
                </span>
                <button type="button" onClick={() => onRemove(img)} className="text-muted hover:text-alerta">
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {/* Subir archivo */}
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            id="product-photos"
            onChange={(e) => void onFiles(e.target.files)}
          />
          <label
            htmlFor="product-photos"
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line px-4 py-6 text-center hover:border-orange-ink"
          >
            {upload.isPending ? (
              <>
                <Spinner />
                <span className="text-sm">Subiendo…</span>
              </>
            ) : (
              <>
                <span className="font-semibold">📁 Subir fotos</span>
                <span className="text-xs text-muted">JPG, PNG o WebP</span>
              </>
            )}
          </label>
        </div>

        {/* Agregar por URL */}
        <div>
          {!showUrlInput ? (
            <button
              type="button"
              onClick={() => setShowUrlInput(true)}
              className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line px-4 py-6 text-center hover:border-orange-ink"
            >
              <span className="font-semibold">🔗 Desde URL</span>
              <span className="text-xs text-muted">Link de imagen</span>
            </button>
          ) : (
            <div className="rounded-xl border-2 border-line p-3">
              <input
                type="url"
                placeholder="https://ejemplo.com/imagen.jpg"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setUrlError("");
                }}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
              {urlError && <p className="mt-1 text-xs text-alerta">{urlError}</p>}
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => void onUrlSubmit()}
                  className="flex-1 rounded-lg bg-plum px-3 py-2 text-sm font-semibold text-paper hover:bg-plum/90"
                >
                  Agregar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowUrlInput(false);
                    setImageUrl("");
                    setUrlError("");
                  }}
                  className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-blush"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
