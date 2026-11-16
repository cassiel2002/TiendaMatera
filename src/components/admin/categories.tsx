"use client";

import { useState, type FormEvent } from "react";
import { useAdminCategories, useDeleteCategory, useSaveCategory } from "@/lib/admin";
import { toUserMessage } from "@/lib/errors";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import type { Category } from "@/lib/types";
import { Button, Field, Input, Spinner } from "@/components/ui/primitives";
import { PageTitle } from "./admin-gate";
import { toast } from "./toaster";

export function Categories() {
  const { data, isLoading, error } = useAdminCategories();

  return (
    <>
      <PageTitle title="Categorías" />
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <section aria-label="Categorías existentes">
          {error ? (
            <p className="text-alerta">{toUserMessage(error)}</p>
          ) : isLoading ? (
            <Spinner className="size-6" />
          ) : data?.length === 0 ? (
            <p className="text-tierra">Todavía no hay categorías. Creá la primera (por ejemplo: Mates, Bombillas, Termos).</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {data?.map((c) => <CategoryRow key={c.id} category={c} />)}
            </ul>
          )}
        </section>
        <section aria-labelledby="new-cat" className="rounded-2xl bg-papel p-5 ring-1 ring-arcilla">
          <h2 id="new-cat" className="font-sans text-base font-semibold tracking-normal">
            Nueva categoría
          </h2>
          <CategoryForm position={(data?.length ?? 0) + 1} />
        </section>
      </div>
    </>
  );
}

function CategoryForm({ category, position, onDone }: { category?: Category; position?: number; onDone?: () => void }) {
  const save = useSaveCategory();
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [description, setDescription] = useState(category?.description ?? "");
  const [order, setOrder] = useState(String(category?.position ?? position ?? 0));
  const [isActive, setIsActive] = useState(category?.is_active ?? true);
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || name.trim().length > 60) return setFormError("El nombre tiene que tener entre 1 y 60 caracteres.");
    if (!SLUG_PATTERN.test(slug)) return setFormError("La URL sólo admite minúsculas, números y guiones.");
    if (!Number.isInteger(Number(order))) return setFormError("El orden tiene que ser un número entero.");
    try {
      await save.mutateAsync({
        id: category?.id ?? null,
        input: { name: name.trim(), slug, description: description.trim() || null, position: Number(order), is_active: isActive },
      });
      toast.ok(category ? "Categoría actualizada." : "Categoría creada.");
      if (!category) {
        setName("");
        setSlug("");
        setSlugTouched(false);
        setDescription("");
      }
      onDone?.();
    } catch (err) {
      setFormError(toUserMessage(err));
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
      <Field label="Nombre">
        {(id) => (
          <Input
            id={id}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
        )}
      </Field>
      <Field label="URL (slug)">
        {(id) => (
          <Input
            id={id}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase());
            }}
          />
        )}
      </Field>
      <Field label="Descripción" hint="Opcional, se muestra arriba de los productos.">
        {(id, d) => <Input id={id} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} aria-describedby={d} />}
      </Field>
      <div className="flex items-end gap-4">
        <Field label="Orden" className="w-24">
          {(id) => <Input id={id} type="number" value={order} onChange={(e) => setOrder(e.target.value)} />}
        </Field>
        <label className="flex h-12 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-5 accent-yerba" />
          Visible
        </label>
      </div>
      {formError && (
        <p role="alert" className="text-sm font-medium text-alerta">
          {formError}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending}>
          {category ? "Guardar" : "Crear categoría"}
        </Button>
        {onDone && (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const del = useDeleteCategory();

  if (editing) {
    return (
      <li className="rounded-2xl bg-papel p-5 ring-1 ring-arcilla">
        <CategoryForm category={category} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-papel px-5 py-4 ring-1 ring-arcilla">
      <div>
        <p className="font-semibold">
          {category.name}
          {!category.is_active && <span className="ml-2 text-sm font-normal text-tierra">(oculta)</span>}
        </p>
        <p className="text-sm text-tierra">
          /{category.slug}, orden {category.position}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-sm">Sus productos quedan sin categoría.</span>
            <Button
              size="sm"
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                del.mutate(category.id, {
                  onSuccess: () => toast.ok("Categoría eliminada."),
                  onError: (e) => toast.error(toUserMessage(e)),
                })
              }
            >
              Eliminar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Volver
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              Editar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
              Eliminar
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
