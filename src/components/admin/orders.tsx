"use client";

import Link from "next/link";
import { useState } from "react";
import { ORDERS_PAGE_SIZE, useDeleteOrder, useOrders, useSetOrderStatus, useUpdateOrderPayment } from "@/lib/admin";
import { channelLabels, deliveryLabels, paymentLabels, paymentStatusLabels, statusLabels } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { customerWhatsappUrl } from "@/lib/whatsapp";
import { Button, buttonClass, cn, Spinner } from "@/components/ui/primitives";
import { PageTitle } from "./admin-gate";
import { toast } from "./toaster";

const tabs: { key: OrderStatus | "all"; label: string }[] = [
  { key: "pending", label: "Pendientes" },
  { key: "confirmed", label: "Confirmados" },
  { key: "completed", label: "Entregados" },
  { key: "cancelled", label: "Cancelados" },
  { key: "all", label: "Todos" },
];

const statusStyle: Record<OrderStatus, string> = {
  pending: "bg-orange/15 text-orange-ink",
  confirmed: "bg-leaf/15 text-leaf",
  completed: "bg-plum/10 text-plum",
  cancelled: "bg-muted/10 text-muted line-through",
};

// Transiciones permitidas (mismas reglas que set_order_status en la base)
const nextActions: Record<OrderStatus, { to: OrderStatus; label: string; variant: "primary" | "secondary" | "danger" }[]> = {
  pending: [
    { to: "confirmed", label: "Confirmar y reservar stock", variant: "primary" },
    { to: "completed", label: "Marcar entregado", variant: "secondary" },
    { to: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  confirmed: [
    { to: "completed", label: "Marcar entregado", variant: "primary" },
    { to: "cancelled", label: "Cancelar y devolver stock", variant: "danger" },
  ],
  completed: [{ to: "cancelled", label: "Anular venta y devolver stock", variant: "danger" }],
  cancelled: [],
};

export function Orders() {
  const [tab, setTab] = useState<OrderStatus | "all">("pending");
  const [page, setPage] = useState(0);
  const { data, isLoading, error, isFetching } = useOrders(tab, page);
  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / ORDERS_PAGE_SIZE));

  return (
    <>
      <PageTitle title="Pedidos y ventas">
        <Link href="/admin/registrar-venta/" className={buttonClass("primary")}>
          Registrar venta
        </Link>
      </PageTitle>

      <div role="tablist" aria-label="Estado" className="mb-6 flex gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setPage(0);
            }}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-semibold",
              tab === t.key ? "bg-plum text-paper" : "bg-paper ring-1 ring-inset ring-line hover:ring-plum/40",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="text-alerta">{toUserMessage(error)}</p>
      ) : isLoading ? (
        <Spinner className="size-6" />
      ) : data && data.orders.length === 0 ? (
        <p className="text-muted">
          {tab === "pending" ? "No hay pedidos esperando confirmación." : "No hay pedidos en este estado."}
        </p>
      ) : (
        <div className={cn("flex flex-col gap-3", isFetching && "opacity-70")}>
          {data?.orders.map((o) => <OrderCard key={o.id} order={o} />)}
          {pages > 1 && (
            <div className="mt-4 flex items-center gap-3">
              <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                Anteriores
              </Button>
              <span className="tabular text-sm text-muted">
                Página {page + 1} de {pages}
              </span>
              <Button variant="secondary" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
                Siguientes
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  const [open, setOpen] = useState(order.status === "pending");
  const [confirming, setConfirming] = useState<OrderStatus | "delete" | null>(null);
  const setStatus = useSetOrderStatus();
  const setPayment = useUpdateOrderPayment();
  const deleteOrder = useDeleteOrder();
  const units = order.order_items.reduce((n, i) => n + i.quantity, 0);

  async function changeStatus(to: OrderStatus) {
    try {
      await setStatus.mutateAsync({ id: order.id, status: to });
      toast.ok(`${order.code}: ${statusLabels[to].toLowerCase()}.`);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setConfirming(null);
    }
  }

  async function handleDelete() {
    try {
      await deleteOrder.mutateAsync(order.id);
      toast.ok(`${order.code} eliminado.`);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setConfirming(null);
    }
  }

  return (
    <article className="rounded-brand bg-paper ring-1 ring-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-left"
      >
        <span className="tabular font-semibold">{order.code}</span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", statusStyle[order.status])}>
          {statusLabels[order.status]}
        </span>
        <span className="text-sm text-muted">{channelLabels[order.channel]}</span>
        <span className="min-w-0 flex-1 truncate text-sm">{order.customer_name ?? "Sin nombre"}</span>
        <span className="text-sm text-muted">{formatDateTime(order.created_at)}</span>
        <span className="tabular w-28 text-right font-display text-lg font-bold">{formatPrice(order.total)}</span>
      </button>

      {open && (
        <div className="grid gap-6 border-t border-line px-5 py-5 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <table className="tabular w-full text-sm">
              <caption className="sr-only">Productos del pedido</caption>
              <thead className="text-left text-muted">
                <tr>
                  <th className="pb-2 font-medium">Producto</th>
                  <th className="pb-2 text-right font-medium">Cant.</th>
                  <th className="pb-2 text-right font-medium">Precio</th>
                  <th className="pb-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.order_items.map((i) => (
                  <tr key={i.id} className="border-t border-line">
                    <td className="py-2">{i.product_name}</td>
                    <td className="py-2 text-right">{i.quantity}</td>
                    <td className="py-2 text-right">{formatPrice(i.unit_price)}</td>
                    <td className="py-2 text-right">{formatPrice(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {Number(order.discount) > 0 && (
                  <tr className="border-t border-line text-muted">
                    <td className="py-2" colSpan={3}>
                      Descuento
                    </td>
                    <td className="py-2 text-right">−{formatPrice(order.discount)}</td>
                  </tr>
                )}
                <tr className="border-t border-line font-semibold">
                  <td className="py-2" colSpan={3}>
                    Total ({units} u.)
                  </td>
                  <td className="py-2 text-right">{formatPrice(order.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-col gap-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {order.customer_phone && (
                <>
                  <dt className="text-muted">WhatsApp</dt>
                  <dd>
                    <a
                      href={customerWhatsappUrl(order.customer_phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-orange-ink underline underline-offset-4"
                    >
                      {order.customer_phone}
                    </a>
                  </dd>
                </>
              )}
              {order.delivery_method && (
                <>
                  <dt className="text-muted">Entrega</dt>
                  <dd>{deliveryLabels[order.delivery_method]}</dd>
                </>
              )}
              {order.delivery_address && (
                <>
                  <dt className="text-muted">Dirección</dt>
                  <dd>{order.delivery_address}</dd>
                </>
              )}
              <dt className="text-muted">Pago</dt>
              <dd>
                {order.payment_method ? paymentLabels[order.payment_method] : "A definir"} ({paymentStatusLabels[order.payment_status].toLowerCase()})
              </dd>
              {(order.utm_source || order.referrer_domain) && (
                <>
                  <dt className="text-muted">Llegó por</dt>
                  <dd>
                    {order.utm_source || order.referrer_domain}
                    {order.utm_medium && ` (${order.utm_medium}`}
                    {order.utm_campaign && `, ${order.utm_campaign}`}
                    {order.utm_medium && ')'}
                  </dd>
                </>
              )}
              {order.notes && (
                <>
                  <dt className="text-muted">Nota</dt>
                  <dd className="whitespace-pre-line">{order.notes}</dd>
                </>
              )}
            </dl>

            {order.status !== "cancelled" && (
              <div className="flex flex-wrap gap-2">
                {order.payment_status !== "paid" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={setPayment.isPending}
                    onClick={() =>
                      setPayment.mutate(
                        { id: order.id, payment_status: "paid" },
                        {
                          onSuccess: () => toast.ok(`${order.code}: marcado como pagado.`),
                          onError: (e) => toast.error(toUserMessage(e)),
                        },
                      )
                    }
                  >
                    Marcar pagado
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={setPayment.isPending}
                    onClick={() =>
                      setPayment.mutate(
                        { id: order.id, payment_status: "unpaid" },
                        { onError: (e) => toast.error(toUserMessage(e)) },
                      )
                    }
                  >
                    Deshacer pago
                  </Button>
                )}
              </div>
            )}

            {nextActions[order.status].length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                {confirming ? (
                  <>
                    <p className="w-full text-sm">
                      {confirming === "cancelled" && order.stock_applied
                        ? "¿Cancelar? Se devuelve el stock de estos productos."
                        : `¿Pasar a “${statusLabels[confirming as OrderStatus]}”?`}
                    </p>
                    <Button
                      size="sm"
                      variant={confirming === "cancelled" ? "danger" : "primary"}
                      loading={setStatus.isPending}
                      onClick={() => void changeStatus(confirming as OrderStatus)}
                    >
                      Sí, confirmar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                      Volver
                    </Button>
                  </>
                ) : confirming !== "delete" ? (
                  nextActions[order.status].map((a) => (
                    <Button
                      key={a.to}
                      size="sm"
                      variant={a.variant}
                      onClick={() => (a.to === "cancelled" ? setConfirming(a.to) : void changeStatus(a.to))}
                      loading={setStatus.isPending && setStatus.variables?.status === a.to}
                    >
                      {a.label}
                    </Button>
                  ))
                ) : null}
              </div>
            )}

            {order.status === "cancelled" && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                {confirming === "delete" ? (
                  <>
                    <p className="w-full text-sm">¿Eliminar definitivamente este pedido? No se puede deshacer.</p>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={deleteOrder.isPending}
                      onClick={() => void handleDelete()}
                    >
                      Sí, eliminar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <Button size="sm" variant="danger" onClick={() => setConfirming("delete")}>
                    🗑️ Eliminar pedido
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
