"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useDashboard } from "@/lib/admin";
import { channelLabels } from "@/lib/config";
import { toUserMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { buttonClass, cn, Spinner } from "@/components/ui/primitives";
import { PageTitle } from "./admin-gate";

type RangeKey = "today" | "7d" | "month" | "30d";

const ranges: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "month", label: "Este mes" },
  { key: "30d", label: "30 días" },
];

// Fechas en hora de Argentina (UTC-3, sin horario de verano).
const AR_OFFSET_MS = -3 * 60 * 60 * 1000;

function startOfDayAR(date: Date): Date {
  const local = new Date(date.getTime() + AR_OFFSET_MS);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - AR_OFFSET_MS);
}

function rangeDates(key: RangeKey): { from: Date; to: Date } {
  const now = new Date();
  const todayStart = startOfDayAR(now);
  const to = new Date(todayStart.getTime() + 24 * 3600_000);
  switch (key) {
    case "today":
      return { from: todayStart, to };
    case "7d":
      return { from: new Date(todayStart.getTime() - 6 * 24 * 3600_000), to };
    case "30d":
      return { from: new Date(todayStart.getTime() - 29 * 24 * 3600_000), to };
    case "month": {
      const local = new Date(now.getTime() + AR_OFFSET_MS);
      const first = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
      return { from: new Date(first - AR_OFFSET_MS), to };
    }
  }
}

function dayKey(d: Date) {
  return new Date(d.getTime() + AR_OFFSET_MS).toISOString().slice(0, 10);
}

export function Dashboard() {
  const [range, setRange] = useState<RangeKey>("7d");
  const { from, to } = useMemo(() => rangeDates(range), [range]);
  const { data, isLoading, error } = useDashboard(from, to);

  const series = useMemo(() => {
    const byDay = new Map((data?.by_day ?? []).map((d) => [d.day, d]));
    const days: { day: string; revenue: number; orders: number }[] = [];
    for (let t = from.getTime(); t < to.getTime(); t += 24 * 3600_000) {
      const key = dayKey(new Date(t));
      const hit = byDay.get(key);
      days.push({ day: key, revenue: Number(hit?.revenue ?? 0), orders: Number(hit?.orders ?? 0) });
    }
    return days;
  }, [data, from, to]);

  const profit = data ? Number(data.revenue) - Number(data.cost) : 0;

  return (
    <>
      <PageTitle title="Resumen">
        <div role="group" aria-label="Período" className="flex gap-1 rounded-full bg-paper p-1 ring-1 ring-line">
          {ranges.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-semibold",
                range === r.key ? "bg-plum text-paper" : "hover:bg-blush",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </PageTitle>

      {error ? (
        <p className="text-alerta">{toUserMessage(error)}</p>
      ) : isLoading || !data ? (
        <Spinner className="size-6" />
      ) : (
        <div className="flex flex-col gap-8">
          {data.pending_orders > 0 && (
            <Link
              href="/admin/pedidos/"
              className="flex items-center justify-between gap-4 rounded-brand bg-plum px-5 py-4 text-paper hover:bg-orange-ink"
            >
              <span className="font-semibold">
                {data.pending_orders === 1
                  ? "Tenés 1 pedido web esperando confirmación"
                  : `Tenés ${data.pending_orders} pedidos web esperando confirmación`}
              </span>
              <span className="text-sm underline underline-offset-4">Revisar</span>
            </Link>
          )}

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-brand bg-line ring-1 ring-line lg:grid-cols-4">
            <Stat label="Vendido" value={formatPrice(data.revenue)} />
            <Stat label="Ventas" value={String(data.orders)} />
            <Stat label="Unidades" value={String(data.units)} />
            <Stat
              label="Ganancia estimada"
              value={formatPrice(profit)}
              note={
                data.items_without_cost > 0
                  ? `${data.items_without_cost} ${data.items_without_cost === 1 ? "ítem" : "ítems"} sin costo cargado: la ganancia real es menor.`
                  : `Ticket promedio ${formatPrice(data.avg_ticket)}`
              }
            />
          </dl>

          <section className="rounded-brand bg-paper p-5 ring-1 ring-line">
            <h2 className="font-sans text-base font-semibold tracking-normal">Vendido por día</h2>
            <SalesChart series={series} />
          </section>

          <div className="grid gap-8 lg:grid-cols-3">
            <ListCard title="Más vendidos" empty="Sin ventas en este período.">
              {data.top_products.map((p) => (
                <Row key={p.name} left={p.name} right={`${p.units} u. · ${formatPrice(p.revenue)}`} />
              ))}
            </ListCard>
            <ListCard title="Por canal" empty="Sin ventas en este período.">
              {data.by_channel.map((c) => (
                <Row key={c.channel} left={channelLabels[c.channel]} right={`${c.orders} · ${formatPrice(c.revenue)}`} />
              ))}
            </ListCard>
            <ListCard title="Por origen" empty="Sin ventas en este período.">
              {data.by_source.map((s) => (
                <Row key={s.source} left={s.source} right={`${s.orders} · ${formatPrice(s.revenue)}`} />
              ))}
            </ListCard>
          </div>

          <div className="grid gap-8 lg:grid-cols-3">
            <ListCard title="Poco stock" empty="Todo con stock suficiente.">
              {data.low_stock.map((p) => (
                <Row
                  key={p.id}
                  left={
                    <Link className="hover:text-orange-ink" href={`/admin/productos/editar/?id=${p.id}`}>
                      {p.name}
                    </Link>
                  }
                  right={p.stock === 0 ? "Sin stock" : `${p.stock} u.`}
                  strong={p.stock === 0}
                />
              ))}
            </ListCard>
          </div>

          <Link href="/admin/registrar-venta/" className={buttonClass("primary", "lg", "self-start")}>
            Registrar una venta
          </Link>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-paper p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="tabular mt-1 font-display text-3xl font-bold">{value}</dd>
      {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
    </div>
  );
}

function ListCard({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="rounded-brand bg-paper p-5 ring-1 ring-line">
      <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
      {children.length === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : <ul className="mt-3 divide-y divide-line">{children}</ul>}
    </section>
  );
}

function Row({ left, right, strong }: { left: React.ReactNode; right: string; strong?: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2 text-sm">
      <span className="min-w-0 truncate">{left}</span>
      <span className={cn("tabular shrink-0", strong ? "font-semibold text-alerta" : "text-muted")}>{right}</span>
    </li>
  );
}

const dayLabel = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });

/** Columnas de una sola serie. Hover/foco muestra el valor; abajo hay una tabla equivalente. */
function SalesChart({ series }: { series: { day: string; revenue: number; orders: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...series.map((d) => d.revenue), 1);
  const labelEvery = Math.ceil(series.length / 8);

  if (series.every((d) => d.revenue === 0)) {
    return <p className="py-10 text-sm text-muted">Todavía no hay ventas en este período.</p>;
  }

  return (
    <div className="mt-4">
      <div className="relative">
        {/* línea de base y guía en el máximo */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" aria-hidden />
        <span className="tabular pointer-events-none absolute -top-2.5 right-0 bg-paper pl-2 text-xs text-muted" aria-hidden>
          {formatPrice(max)}
        </span>
        <div className="flex h-48 items-end gap-0.5 border-b border-plum/30" onMouseLeave={() => setActive(null)}>
          {series.map((d, i) => {
            const date = new Date(`${d.day}T00:00:00Z`);
            return (
              <button
                key={d.day}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${dayLabel.format(date)}: ${formatPrice(d.revenue)}, ${d.orders} ventas`}
              >
                <span
                  className={cn(
                    "block w-full max-w-6 rounded-t-[4px] bg-orange transition-opacity",
                    active !== null && active !== i && "opacity-45",
                    d.revenue === 0 && "bg-transparent",
                  )}
                  style={{ height: `${(d.revenue / max) * 100}%` }}
                />
                {active === i && (
                  <span className="tabular pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-plum px-3 py-2 text-left text-xs text-paper shadow-lg">
                    <span className="block font-semibold">{dayLabel.format(date)}</span>
                    {formatPrice(d.revenue)} · {d.orders} {d.orders === 1 ? "venta" : "ventas"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-0.5 text-[11px] text-muted" aria-hidden>
        {series.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">
            {i % labelEvery === 0 ? dayLabel.format(new Date(`${d.day}T00:00:00Z`)) : ""}
          </span>
        ))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted">Ver como tabla</summary>
        <table className="tabular mt-2 w-full max-w-md text-left">
          <thead>
            <tr className="text-muted">
              <th className="py-1 font-medium">Día</th>
              <th className="py-1 text-right font-medium">Ventas</th>
              <th className="py-1 text-right font-medium">Vendido</th>
            </tr>
          </thead>
          <tbody>
            {series
              .filter((d) => d.orders > 0)
              .map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-1">{dayLabel.format(new Date(`${d.day}T00:00:00Z`))}</td>
                  <td className="py-1 text-right">{d.orders}</td>
                  <td className="py-1 text-right">{formatPrice(d.revenue)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
