"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { fetchProducts } from "@/lib/catalog";
import { deliveryOptions, siteConfig, webPaymentOptions } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { getSupabase, IS_DEMO } from "@/lib/supabase";
import type { CreateOrderResult, DeliveryMethod, PaymentMethod } from "@/lib/types";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";
import { cartSubtotal, useCart, whenCartHydrated } from "@/store/cart";
import { Button, buttonClass, cn, Field, Input, QuantityStepper, Textarea } from "@/components/ui/primitives";
import { ProductImage } from "./product-image";

const CUSTOMER_KEY = "rdm-customer-v1";

const schema = z
  .object({
    name: z.string().trim().min(2, "Escribí tu nombre.").max(80, "Máximo 80 caracteres."),
    phone: z
      .string()
      .trim()
      .min(1, "Escribí tu número de WhatsApp.")
      .regex(/^[0-9+() -]{6,25}$/, "Usá sólo números, espacios o +.")
      .refine((v) => v.replace(/\D/g, "").length >= 8, "Revisá el número: parece incompleto."),
    delivery_method: z.enum(["pickup_local", "pickup_capital", "delivery"], { message: "Elegí cómo lo recibís." }),
    address: z.string().trim().max(300, "Máximo 300 caracteres."),
    payment_method: z.union([z.enum(["efectivo", "transferencia"]), z.literal("")]),
    notes: z.string().trim().max(500, "Máximo 500 caracteres."),
  })
  .refine((v) => v.delivery_method !== "delivery" || v.address.length >= 5, {
    path: ["address"],
    message: "Necesitamos la dirección y la localidad para el envío.",
  });

type FormValues = z.input<typeof schema>;
type FieldErrors = Partial<Record<keyof FormValues, string>>;

const emptyForm: FormValues = {
  name: "",
  phone: "",
  delivery_method: "pickup_local",
  address: "",
  payment_method: "",
  notes: "",
};

/** Datos del cliente recordados en este navegador (comodidad; no se envían a ningún lado). */
function loadSavedCustomer(): FormValues {
  if (typeof window === "undefined") return emptyForm;
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "null") as Partial<FormValues> | null;
    if (!saved || typeof saved !== "object") return emptyForm;
    const pick = (v: unknown) => (typeof v === "string" ? v : "");
    const delivery = deliveryOptions.some((o) => o.value === saved.delivery_method)
      ? (saved.delivery_method as FormValues["delivery_method"])
      : emptyForm.delivery_method;
    return { ...emptyForm, name: pick(saved.name), phone: pick(saved.phone), address: pick(saved.address), delivery_method: delivery };
  } catch {
    return emptyForm;
  }
}

interface Sent {
  code: string | null;
  url: string;
}

export function Checkout() {
  const { items, setQuantity, remove, syncWithCatalog, clear } = useCart();
  const [form, setForm] = useState<FormValues>(loadSavedCustomer);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "sending">("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [changes, setChanges] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void whenCartHydrated().then(() => setHydrated(true));
  }, []);

  // Al entrar, actualizamos precios y stock del carrito con el catálogo real.
  useEffect(() => {
    let cancelled = false;
    void whenCartHydrated().then(async () => {
      try {
        const products = await fetchProducts();
        if (cancelled) return;
        const r = syncWithCatalog(products);
        const msgs = [
          r.removed.length && `Sacamos del pedido lo que ya no está disponible: ${r.removed.join(", ")}.`,
          r.adjusted.length && `Ajustamos la cantidad por stock: ${r.adjusted.join(", ")}.`,
          r.repriced.length && `Se actualizó el precio de: ${r.repriced.join(", ")}.`,
        ].filter(Boolean);
        if (msgs.length) setChanges(msgs.join(" "));
      } catch {
        /* sin conexión: el servidor valida igual al enviar */
      }
    });
    return () => {
      cancelled = true;
    };
  }, [syncWithCatalog]);

  const subtotal = cartSubtotal(items);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFallbackUrl(null);
    if (honeypot.current?.value) return; // bot

    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormValues;
        next[key] ??= issue.message;
      }
      setErrors(next);
      const firstKey = Object.keys(next)[0];
      document.querySelector<HTMLElement>(`[name="${firstKey}"]`)?.focus();
      return;
    }
    if (items.length === 0) return;

    const v = parsed.data;
    const customer = {
      name: v.name,
      phone: v.phone,
      delivery_method: v.delivery_method as DeliveryMethod,
      address: v.delivery_method === "delivery" ? v.address : "",
      payment_method: v.payment_method as PaymentMethod | "",
      notes: v.notes,
    };

    try {
      localStorage.setItem(
        CUSTOMER_KEY,
        JSON.stringify({ name: v.name, phone: v.phone, delivery_method: v.delivery_method, address: v.address }),
      );
    } catch {
      /* ignorar */
    }

    setStatus("sending");
    try {
      const { data, error } = await getSupabase().rpc("create_order", {
        p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
        p_customer: { ...customer, payment_method: customer.payment_method || null },
      });
      if (error) throw error;
      const result = data as CreateOrderResult;
      const url = whatsappUrl(
        buildOrderMessage({ code: result.code, items: result.items, total: result.total, customer }),
      );
      clear();
      setSent({ code: result.code, url });
      // En la demo no salimos de la página: los datos de prueba viven en memoria.
      if (!IS_DEMO) window.location.assign(url);
    } catch (err) {
      const message = toUserMessage(err);
      setFormError(message);
      // Si falló la conexión (no una validación), igual dejamos mandar el pedido por WhatsApp.
      const isValidation = (err as { code?: string })?.code === "P0001" || (err as { code?: string })?.code === "22023";
      if (!isValidation) {
        setFallbackUrl(
          whatsappUrl(
            buildOrderMessage({
              items: items.map((i) => ({ name: i.name, quantity: i.quantity, line_total: i.price * i.quantity })),
              total: subtotal,
              customer,
            }),
          ),
        );
      }
    } finally {
      setStatus("idle");
    }
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-16">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-5xl font-bold">¡Pedido armado!</h1>
          {sent.code && (
            <p className="mt-4 text-lg">
              Tu número de pedido es <strong className="tabular">{sent.code}</strong>.
            </p>
          )}
          <p className="mt-2 text-muted">
            {IS_DEMO
              ? "En la tienda real se abre WhatsApp con el detalle del pedido. Acá podés verlo en el panel, en Pedidos y ventas."
              : "Te abrimos WhatsApp con el detalle. Mandá el mensaje y te respondemos para coordinar la entrega y el pago."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={sent.url} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
              Abrir WhatsApp
            </a>
            <Link href="/" className={buttonClass("secondary", "lg")}>
              Volver al catálogo
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!hydrated) {
    return <div className="mx-auto max-w-6xl px-5 pt-10" aria-busy />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-16">
        <h1 className="text-5xl font-bold">Tu pedido está vacío</h1>
        <p className="mt-3 text-muted">Agregá productos desde el catálogo y volvé acá para enviarlo.</p>
        <Link href="/" className={buttonClass("primary", "lg", "mt-8")}>
          Ver el catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10">
      <h1 className="text-5xl font-bold sm:text-6xl">Tu pedido</h1>
      <p className="mt-3 max-w-xl text-muted">
        Revisá los productos, dejanos tus datos y te abrimos WhatsApp con todo listo para enviar. Por ahora no se paga
        en la web.
      </p>

      {changes && (
        <p role="status" className="mt-6 max-w-2xl rounded-xl bg-blush px-4 py-3 text-sm">
          {changes}
        </p>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_26rem]">
        <section aria-labelledby="items-title">
          <h2 id="items-title" className="sr-only">
            Productos
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.productId} className="flex gap-4 py-5">
                <Link
                  href={`/producto/?p=${encodeURIComponent(item.slug)}`}
                  className="relative size-24 shrink-0 overflow-hidden rounded-brand bg-blush"
                >
                  <ProductImage path={item.imagePath} alt={item.name} sizes="96px" />
                </Link>
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="tabular text-sm text-muted">{formatPrice(item.price)} c/u</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <QuantityStepper
                      value={item.quantity}
                      max={Math.min(item.stock, 50)}
                      label={item.name}
                      onChange={(q) => setQuantity(item.productId, q)}
                    />
                    <p className="tabular w-24 text-right font-semibold">{formatPrice(item.price * item.quantity)}</p>
                    <button
                      type="button"
                      onClick={() => remove(item.productId)}
                      className="text-sm text-muted hover:text-alerta"
                      aria-label={`Quitar ${item.name}`}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-muted">Total estimado</span>
            <span className="tabular font-display text-3xl font-bold">{formatPrice(subtotal)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">El envío, si corresponde, se coordina aparte.</p>
        </section>

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" aria-labelledby="datos-title">
          <h2 id="datos-title" className="text-2xl font-bold">
            Tus datos
          </h2>

          {/* Campo trampa para bots: invisible para personas */}
          <input
            ref={honeypot}
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="absolute -left-[9999px] size-px opacity-0"
          />

          <Field label="Nombre" error={errors.name}>
            {(id, d) => (
              <Input
                id={id}
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={d}
              />
            )}
          </Field>

          <Field label="WhatsApp" hint="Con código de área. Ej.: 380 4123456" error={errors.phone}>
            {(id, d) => (
              <Input
                id={id}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={d}
              />
            )}
          </Field>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">¿Cómo lo recibís?</legend>
            <div className="flex flex-col gap-2">
              {deliveryOptions.map((o) => (
                <label
                  key={o.value}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-xl bg-paper p-4 ring-1 ring-inset transition-colors",
                    form.delivery_method === o.value ? "bg-blush-soft ring-2 ring-orange" : "ring-line hover:bg-blush-soft",
                  )}
                >
                  <input
                    type="radio"
                    name="delivery_method"
                    value={o.value}
                    checked={form.delivery_method === o.value}
                    onChange={() => update("delivery_method", o.value)}
                    className="mt-1 accent-orange"
                  />
                  <span>
                    <span className="block font-semibold">{o.label}</span>
                    <span className="block text-sm text-muted">{o.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {form.delivery_method === "delivery" && (
            <Field label="Dirección y localidad" error={errors.address}>
              {(id, d) => (
                <Input
                  id={id}
                  name="address"
                  autoComplete="street-address"
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby={d}
                />
              )}
            </Field>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">¿Cómo preferís pagar?</legend>
            <div className="flex flex-wrap gap-2">
              {[{ value: "" as const, label: "Lo vemos después" }, ...webPaymentOptions].map((o) => (
                <label
                  key={o.value || "none"}
                  className={cn(
                    "cursor-pointer rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset transition-colors",
                    form.payment_method === o.value ? "bg-plum text-white ring-plum" : "bg-paper text-plum ring-line hover:bg-blush",
                  )}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    value={o.value}
                    checked={form.payment_method === o.value}
                    onChange={() => update("payment_method", o.value as FormValues["payment_method"])}
                    className="sr-only"
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Nota (opcional)" hint="Color que preferís, horario para retirar, etc." error={errors.notes}>
            {(id, d) => (
              <Textarea
                id={id}
                name="notes"
                maxLength={500}
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={d}
              />
            )}
          </Field>

          {formError && (
            <div role="alert" className="rounded-xl bg-alerta/10 px-4 py-3 text-sm text-alerta">
              <p className="font-semibold">{formError}</p>
              {fallbackUrl && (
                <a href={fallbackUrl} className="mt-2 inline-block font-semibold underline underline-offset-4">
                  Enviar el pedido igual por WhatsApp
                </a>
              )}
            </div>
          )}

          <Button type="submit" size="lg" loading={status === "sending"} disabled={items.length === 0}>
            Enviar pedido por WhatsApp
          </Button>
          {!siteConfig.whatsappNumber && (
            <p className="text-sm text-alerta">Falta configurar el número de WhatsApp de la tienda.</p>
          )}
        </form>
      </div>
    </div>
  );
}
