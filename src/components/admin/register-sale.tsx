"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useAdminProducts, useRegisterSale, type SaleInput } from "@/lib/admin";
import { channelLabels, paymentLabels } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatPrice, parseAmount } from "@/lib/format";
import type { AdminProduct, PaymentMethod } from "@/lib/types";
import { Button, Field, Input, Select, Spinner, Textarea } from "@/components/ui/primitives";
import { ProductImage } from "@/components/shop/product-image";
import { PageTitle } from "./admin-gate";
import { toast } from "./toaster";

interface Line {
  product: AdminProduct;
  quantity: number;
  price: string;
}

const channels: SaleInput["channel"][] = ["local", "instagram", "whatsapp", "other"];
const payments = Object.keys(paymentLabels) as PaymentMethod[];

export function RegisterSale() {
  const { data: products, isLoading, error } = useAdminProducts();
  const register = useRegisterSale();
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [channel, setChannel] = useState<SaleInput["channel"]>("local");
  const [payment, setPayment] = useState<PaymentMethod>("efectivo");
  const [paid, setPaid] = useState(true);
  const [discount, setDiscount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSale, setLastSale] = useState<{ code: string; total: number } | null>(null);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!products) return [];
    return products
      .filter((p) => !lines.some((l) => l.product.id === p.id))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
      .slice(0, 8);
  }, [products, search, lines]);

  const subtotal = lines.reduce((n, l) => n + (parseAmount(l.price) || 0) * l.quantity, 0);
  const discountValue = discount.trim() ? parseAmount(discount) : 0;
  const total = subtotal - (Number.isFinite(discountValue) ? discountValue : 0);

  function addLine(product: AdminProduct) {
    setLines((ls) => [...ls, { product, quantity: 1, price: String(product.price) }]);
    setSearch("");
  }

  function updateLine(id: string, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.product.id === id ? { ...l, ...patch } : l)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (lines.length === 0) return setFormError("Agregá al menos un producto.");
    for (const l of lines) {
      const price = parseAmount(l.price);
      if (!Number.isFinite(price) || price < 0) return setFormError(`Revisá el precio de ${l.product.name}.`);
      if (!Number.isInteger(l.quantity) || l.quantity < 1) return setFormError(`Revisá la cantidad de ${l.product.name}.`);
      if (l.quantity > l.product.stock) {
        return setFormError(`No alcanza el stock de ${l.product.name}: hay ${l.product.stock}. Actualizá el stock primero.`);
      }
    }
    if (!Number.isFinite(discountValue) || discountValue < 0 || discountValue > subtotal) {
      return setFormError("El descuento tiene que estar entre 0 y el subtotal.");
    }

    try {
      const result = await register.mutateAsync({
        items: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity, unit_price: parseAmount(l.price) })),
        channel,
        payment_method: payment,
        paid,
        discount: discountValue,
        customer_name: customerName,
        customer_phone: customerPhone,
        notes,
      });
      toast.ok(`Venta ${result.code} registrada: ${formatPrice(result.total)}.`);
      setLastSale({ code: result.code, total: result.total });
      setLines([]);
      setDiscount("");
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
    } catch (err) {
      setFormError(toUserMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Registrar venta" />
      <p className="-mt-4 mb-8 max-w-2xl text-tierra">
        Para ventas en el local, por Instagram o por WhatsApp que no entraron como pedido web. Se descuenta el stock en el
        momento.
      </p>

      {lastSale && (
        <p role="status" className="mb-6 rounded-xl bg-yerba/10 px-4 py-3 text-sm text-yerba-oscuro">
          Última venta: <strong>{lastSale.code}</strong> por {formatPrice(lastSale.total)}.{" "}
          <Link href="/admin/pedidos/" className="underline underline-offset-4">
            Ver ventas
          </Link>
        </p>
      )}

      <form onSubmit={onSubmit} className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="sale-products" className="flex flex-col gap-4">
          <h2 id="sale-products" className="text-2xl font-bold">
            Productos
          </h2>
          <Field label="Buscar producto">
            {(id) => (
              <Input id={id} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o SKU" autoComplete="off" />
            )}
          </Field>
          {error ? (
            <p className="text-alerta">{toUserMessage(error)}</p>
          ) : isLoading ? (
            <Spinner />
          ) : (
            (search || lines.length === 0) && (
              <ul className="divide-y divide-arcilla rounded-2xl bg-papel ring-1 ring-arcilla">
                {results.length === 0 && <li className="px-4 py-3 text-sm text-tierra">No hay coincidencias.</li>}
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => addLine(p)}
                      disabled={p.stock <= 0}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-arcilla-claro disabled:opacity-50"
                    >
                      <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-arcilla-claro">
                        <ProductImage path={p.product_images[0]?.path} alt="" sizes="40px" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">{p.name}</span>
                        <span className="text-sm text-tierra">
                          {p.stock <= 0 ? "Sin stock" : `Stock ${p.stock}`}
                          {!p.is_active && " (oculto en la tienda)"}
                        </span>
                      </span>
                      <span className="tabular text-sm">{formatPrice(p.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}

          {lines.length > 0 && (
            <ul className="flex flex-col gap-3">
              {lines.map((l) => (
                <li key={l.product.id} className="flex flex-wrap items-end gap-3 rounded-2xl bg-papel p-4 ring-1 ring-arcilla">
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold">{l.product.name}</p>
                    <p className="text-sm text-tierra">Stock {l.product.stock}</p>
                  </div>
                  <Field label="Cant." className="w-24">
                    {(id) => (
                      <Input
                        id={id}
                        type="number"
                        min={1}
                        max={l.product.stock}
                        inputMode="numeric"
                        value={l.quantity}
                        onChange={(e) => updateLine(l.product.id, { quantity: Math.floor(Number(e.target.value)) })}
                      />
                    )}
                  </Field>
                  <Field label="Precio c/u" className="w-36">
                    {(id) => (
                      <Input id={id} inputMode="decimal" value={l.price} onChange={(e) => updateLine(l.product.id, { price: e.target.value })} />
                    )}
                  </Field>
                  <Button variant="ghost" size="sm" onClick={() => setLines((ls) => ls.filter((x) => x.product.id !== l.product.id))}>
                    Quitar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="sale-details" className="flex flex-col gap-4">
          <h2 id="sale-details" className="text-2xl font-bold">
            Detalle
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Canal">
              {(id) => (
                <Select id={id} value={channel} onChange={(e) => setChannel(e.target.value as SaleInput["channel"])}>
                  {channels.map((c) => (
                    <option key={c} value={c}>
                      {channelLabels[c]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Medio de pago">
              {(id) => (
                <Select id={id} value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
                  {payments.map((p) => (
                    <option key={p} value={p}>
                      {paymentLabels[p]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-5 accent-yerba" />
            Ya está pagada
          </label>
          <Field label="Descuento ($)" hint="Opcional">
            {(id, d) => <Input id={id} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} aria-describedby={d} />}
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Cliente" hint="Opcional">
              {(id, d) => <Input id={id} value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={80} aria-describedby={d} />}
            </Field>
            <Field label="Teléfono" hint="Opcional">
              {(id, d) => <Input id={id} type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} maxLength={25} aria-describedby={d} />}
            </Field>
          </div>
          <Field label="Nota" hint="Opcional">
            {(id, d) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} aria-describedby={d} />}
          </Field>

          <div className="rounded-2xl bg-papel p-5 ring-1 ring-arcilla">
            <div className="flex justify-between text-sm text-tierra">
              <span>Subtotal</span>
              <span className="tabular">{formatPrice(subtotal)}</span>
            </div>
            {discountValue > 0 && (
              <div className="flex justify-between text-sm text-tierra">
                <span>Descuento</span>
                <span className="tabular">−{formatPrice(discountValue)}</span>
              </div>
            )}
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-semibold">Total</span>
              <span className="tabular font-display text-3xl font-bold">{formatPrice(Math.max(total, 0))}</span>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-sm font-medium text-alerta">
              {formError}
            </p>
          )}
          <Button type="submit" size="lg" loading={register.isPending} disabled={lines.length === 0}>
            Registrar venta
          </Button>
        </section>
      </form>
    </>
  );
}
