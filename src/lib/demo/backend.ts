/**
 * Backend falso para la DEMO (NEXT_PUBLIC_DEMO=1). Imita las respuestas de
 * Supabase que usa la app, con datos en memoria: se reinicia al recargar.
 * Nunca se incluye en el build normal (ver lib/supabase.ts).
 *
 * Las reglas de negocio son una copia simplificada de las funciones SQL;
 * la fuente de verdad sigue siendo supabase/migrations/0001_schema.sql.
 */
import type { OrderChannel, OrderStatus } from "../types";
import { DEMO_LOGIN } from "./credentials";

interface Cat { id: string; name: string; slug: string; description: string | null; position: number; is_active: boolean }
interface Img { id: string; product_id: string; path: string; alt: string | null; position: number }
interface Prod {
  id: string; category_id: string | null; name: string; slug: string; description: string | null;
  price: number; compare_at_price: number | null; stock: number; sku: string | null;
  is_active: boolean; is_featured: boolean; position: number; created_at: string; updated_at: string;
}
interface Item { id: string; order_id: string; product_id: string | null; product_name: string; unit_price: number; unit_cost: number | null; quantity: number; line_total: number }
interface Ord {
  id: string; order_number: number; code: string; status: OrderStatus; channel: OrderChannel;
  customer_name: string | null; customer_phone: string | null; delivery_method: string | null; delivery_address: string | null;
  notes: string | null; payment_method: string | null; payment_status: string; payment_provider: string | null; payment_reference: string | null;
  subtotal: number; discount: number; total: number; stock_applied: boolean; created_at: string;
  confirmed_at: string | null; completed_at: string | null; cancelled_at: string | null;
}

const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
const now = () => new Date().toISOString();
const daysAgo = (d: number, h = 18) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, 0, 0, 0);
  return t.toISOString();
};

// ----------------------------------------------------------------- datos
const cats: Cat[] = [
  { id: "c-mates", name: "Mates", slug: "mates", description: "Impresos en 3D: livianos, fáciles de lavar y en varios colores.", position: 1, is_active: true },
  { id: "c-acc", name: "Accesorios", slug: "accesorios", description: null, position: 2, is_active: true },
  { id: "c-yerba", name: "Yerbas", slug: "yerbas", description: null, position: 3, is_active: true },
];

const P = (id: string, cat: string, name: string, slug: string, price: number, stock: number, extra: Partial<Prod> = {}): Prod => ({
  id, category_id: cat, name, slug, description: null, price, compare_at_price: null, stock, sku: null,
  is_active: true, is_featured: false, position: 0, created_at: daysAgo(20), updated_at: daysAgo(2), ...extra,
});

const prods: Prod[] = [
  P("p1", "c-mates", "Mate 3D verde hoja", "mate-3d-verde-hoja", 15000, 2, { is_featured: true, position: 1, compare_at_price: 18000, description: "Mate impreso en 3D en PLA apto alimentos.\nCapacidad aprox. 200 ml. Se lava con agua tibia." }),
  P("p2", "c-mates", "Mate 3D terracota", "mate-3d-terracota", 15000, 5, { is_featured: true, position: 2, description: "Mismo modelo, en terracota. Ideal para regalar." }),
  P("p3", "c-mates", "Mate 3D ciruela", "mate-3d-ciruela", 16500, 0, { position: 3 }),
  P("p4", "c-acc", "Despolvillador", "despolvillador", 12000, 3, { position: 4, description: "Sacá el polvo de la yerba antes de cebar: el mate dura más y no se tapa la bombilla." }),
  P("p5", "c-acc", "Cuña para mate", "cuna-para-mate", 6000, 8, { position: 5, description: "Armá la montañita de yerba de una." }),
  P("p6", "c-acc", "Bombilla pico de loro", "bombilla-pico-de-loro", 9000, 4, { position: 6 }),
  P("p7", "c-yerba", "Yerba del Rincón 500 g", "yerba-del-rincon", 4500, 12, { position: 7, description: "La que usamos en el local." }),
];

const images: Img[] = [
  ["p1", "mate-verde"], ["p1", "mate-terracota"], ["p2", "mate-terracota"], ["p3", "mate-ciruela"],
  ["p4", "despolvillador"], ["p5", "cuna"], ["p6", "bombilla"],
].map(([pid, file], i) => ({ id: `img${i}`, product_id: pid, path: `demo/${file}.webp`, alt: null, position: i === 1 ? 1 : 0 }));

const costs = new Map<string, number>([["p1", 9000], ["p2", 9000], ["p3", 9000], ["p4", 7200], ["p5", 3500], ["p6", 5000]]);

const orders: Ord[] = [];
const items: Item[] = [];
let orderSeq = 0;

/** Fotos subidas en la demo: quedan en memoria como data: URL (lib/images.ts las lee). */
const demoGlobal = globalThis as { __rdmDemoImages?: Map<string, string> };
const uploadedImages = (demoGlobal.__rdmDemoImages ??= new Map<string, string>());

function addOrder(o: Partial<Ord>, lines: { pid: string; qty: number; price?: number }[]): Ord {
  orderSeq += 1;
  const id = uid();
  const its = lines.map((l) => {
    const p = prods.find((x) => x.id === l.pid)!;
    const unit = l.price ?? p.price;
    return { id: uid(), order_id: id, product_id: p.id, product_name: p.name, unit_price: unit, unit_cost: costs.get(p.id) ?? null, quantity: l.qty, line_total: unit * l.qty };
  });
  const subtotal = its.reduce((n, i) => n + i.line_total, 0);
  const order: Ord = {
    id, order_number: orderSeq, code: `RDM-${String(orderSeq).padStart(5, "0")}`, status: "pending", channel: "web",
    customer_name: null, customer_phone: null, delivery_method: null, delivery_address: null, notes: null,
    payment_method: null, payment_status: "unpaid", payment_provider: null, payment_reference: null,
    subtotal, discount: o.discount ?? 0, total: subtotal - (o.discount ?? 0), stock_applied: false,
    created_at: now(), confirmed_at: null, completed_at: null, cancelled_at: null, ...o,
  };
  orders.push(order);
  items.push(...its);
  return order;
}

// Historial de ejemplo (no toca el stock inicial)
const seedSale = (d: number, channel: OrderChannel, lines: { pid: string; qty: number }[], name: string | null) =>
  addOrder({ status: "completed", channel, customer_name: name, payment_method: "transferencia", payment_status: "paid", stock_applied: true, created_at: daysAgo(d), confirmed_at: daysAgo(d), completed_at: daysAgo(d) }, lines);
seedSale(6, "local", [{ pid: "p2", qty: 1 }, { pid: "p5", qty: 1 }], null);
seedSale(5, "instagram", [{ pid: "p1", qty: 2 }], "Juli");
seedSale(3, "instagram", [{ pid: "p4", qty: 1 }, { pid: "p6", qty: 1 }], "Mauro");
seedSale(1, "local", [{ pid: "p2", qty: 1 }, { pid: "p7", qty: 2 }], null);
addOrder({ customer_name: "Ana Pérez", customer_phone: "380 4123456", delivery_method: "pickup_local", payment_method: "transferencia", notes: "Si puede ser el verde", created_at: daysAgo(0, 10) }, [{ pid: "p1", qty: 1 }, { pid: "p5", qty: 1 }]);

// ----------------------------------------------------------------- helpers
class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const imgsOf = (pid: string) => images.filter((i) => i.product_id === pid).sort((a, b) => a.position - b.position);
const publicProduct = (p: Prod) => ({ ...p, product_images: imgsOf(p.id) });
const adminProduct = (p: Prod) => ({ ...publicProduct(p), product_costs: costs.has(p.id) ? { unit_cost: costs.get(p.id) } : null });
const fullOrder = (o: Ord) => ({ ...o, order_items: items.filter((i) => i.order_id === o.id) });

function filtersOf(url: URL) {
  const out: [string, string][] = [];
  url.searchParams.forEach((v, k) => {
    if (v.startsWith("eq.")) out.push([k, v.slice(3)]);
  });
  return out;
}
function matches(row: object, filters: [string, string][]) {
  return filters.every(([k, v]) => String((row as Record<string, unknown>)[k]) === v);
}
function respondRows(rows: unknown[], req: Request, url: URL) {
  const single = (req.headers.get("Accept") ?? "").includes("vnd.pgrst.object");
  if (single) {
    if (rows.length !== 1) throw new ApiError(406, "PGRST116", "JSON object requested, multiple (or no) rows returned");
    return reply(200, rows[0]);
  }
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? rows.length);
  const page = rows.slice(offset, offset + limit);
  const headers: Record<string, string> = {};
  if ((req.headers.get("Prefer") ?? "").includes("count=exact")) {
    headers["Content-Range"] = `${offset}-${offset + page.length - 1}/${rows.length}`;
  }
  return reply(200, page, headers);
}

function applyStock(o: Ord, direction: -1 | 1) {
  const its = items.filter((i) => i.order_id === o.id && i.product_id);
  if (direction < 0) {
    for (const i of its) {
      const p = prods.find((x) => x.id === i.product_id);
      if (p && p.stock < i.quantity) {
        throw new ApiError(400, "P0001", `Stock insuficiente para "${i.product_name}": hay ${p.stock}, se necesitan ${i.quantity}`);
      }
    }
  }
  for (const i of its) {
    const p = prods.find((x) => x.id === i.product_id);
    if (p) p.stock += direction * i.quantity;
  }
  o.stock_applied = direction < 0;
}

// ----------------------------------------------------------------- rpc
type Json = Record<string, unknown>;

function rpc(name: string, args: Json, isAdmin: boolean) {
  if (name !== "create_order" && !isAdmin) throw new ApiError(403, "42501", "No autorizado");

  if (name === "create_order") {
    const c = args.p_customer as Json;
    const lines = (args.p_items as { product_id: string; quantity: number }[]).map((i) => ({ pid: i.product_id, qty: i.quantity }));
    if (!lines.length) throw new ApiError(400, "22023", "El pedido está vacío");
    for (const l of lines) {
      const p = prods.find((x) => x.id === l.pid && x.is_active);
      if (!p) throw new ApiError(400, "P0001", "Algunos productos ya no están disponibles. Actualizá el carrito.");
      if (l.qty > p.stock) throw new ApiError(400, "P0001", `Sin stock suficiente: ${p.name} (quedan ${p.stock})`);
    }
    const o = addOrder(
      {
        customer_name: String(c.name), customer_phone: String(c.phone), delivery_method: String(c.delivery_method),
        delivery_address: c.delivery_method === "delivery" ? String(c.address ?? "") : null,
        notes: (c.notes as string) || null, payment_method: (c.payment_method as string) || null,
      },
      lines,
    );
    return {
      code: o.code,
      total: o.total,
      items: items.filter((i) => i.order_id === o.id).map((i) => ({ name: i.product_name, quantity: i.quantity, unit_price: i.unit_price, line_total: i.line_total })),
    };
  }

  if (name === "register_sale") {
    const s = args.p_sale as Json;
    const lines = (args.p_items as { product_id: string; quantity: number; unit_price: number }[]).map((i) => ({ pid: i.product_id, qty: i.quantity, price: i.unit_price }));
    const o = addOrder(
      {
        status: "completed", channel: s.channel as OrderChannel, customer_name: (s.customer_name as string) || null,
        customer_phone: (s.customer_phone as string) || null, notes: (s.notes as string) || null,
        payment_method: (s.payment_method as string) || null, payment_status: s.paid ? "paid" : "unpaid",
        discount: Number(s.discount ?? 0), confirmed_at: now(), completed_at: now(),
      },
      lines,
    );
    try {
      applyStock(o, -1);
    } catch (e) {
      orders.splice(orders.indexOf(o), 1);
      throw e;
    }
    return { id: o.id, code: o.code, total: o.total };
  }

  if (name === "set_order_status") {
    const o = orders.find((x) => x.id === args.p_order_id);
    if (!o) throw new ApiError(404, "P0002", "Pedido inexistente");
    const to = args.p_status as OrderStatus;
    const ok: Record<OrderStatus, OrderStatus[]> = { pending: ["confirmed", "completed", "cancelled"], confirmed: ["completed", "cancelled"], completed: ["cancelled"], cancelled: [] };
    if (!ok[o.status].includes(to)) throw new ApiError(400, "22023", `No se puede pasar de ${o.status} a ${to}`);
    if ((to === "confirmed" || to === "completed") && !o.stock_applied) applyStock(o, -1);
    if (to === "cancelled" && o.stock_applied) applyStock(o, 1);
    o.status = to;
    if (to === "confirmed" || to === "completed") o.confirmed_at ??= now();
    if (to === "completed") o.completed_at = now();
    if (to === "cancelled") o.cancelled_at = now();
    return o;
  }

  if (name === "admin_dashboard") {
    const from = new Date(String(args.p_from)).getTime();
    const to = new Date(String(args.p_to)).getTime();
    const sold = orders.filter((o) => {
      const t = new Date(o.confirmed_at ?? o.created_at).getTime();
      return (o.status === "confirmed" || o.status === "completed") && t >= from && t < to;
    });
    const soldItems = items.filter((i) => sold.some((o) => o.id === i.order_id));
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    const group = <T,>(xs: T[], key: (x: T) => string) => xs.reduce<Record<string, T[]>>((acc, x) => ((acc[key(x)] ??= []).push(x), acc), {});
    const dayKey = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
    const revenue = sum(sold.map((o) => o.total));
    return {
      revenue, orders: sold.length, units: sum(soldItems.map((i) => i.quantity)),
      avg_ticket: sold.length ? Math.round(revenue / sold.length) : 0,
      cost: sum(soldItems.map((i) => (i.unit_cost ?? 0) * i.quantity)),
      items_without_cost: soldItems.filter((i) => i.unit_cost == null).length,
      pending_orders: orders.filter((o) => o.status === "pending").length,
      by_day: Object.entries(group(sold, (o) => dayKey(o.confirmed_at ?? o.created_at))).map(([day, os]) => ({ day, revenue: sum(os.map((o) => o.total)), orders: os.length })),
      by_channel: Object.entries(group(sold, (o) => o.channel)).map(([channel, os]) => ({ channel, revenue: sum(os.map((o) => o.total)), orders: os.length })).sort((a, b) => b.revenue - a.revenue),
      top_products: Object.entries(group(soldItems, (i) => i.product_name)).map(([name, is]) => ({ name, units: sum(is.map((i) => i.quantity)), revenue: sum(is.map((i) => i.line_total)) })).sort((a, b) => b.units - a.units).slice(0, 5),
      low_stock: prods.filter((p) => p.is_active && p.stock <= 2).map((p) => ({ id: p.id, name: p.name, stock: p.stock })).sort((a, b) => a.stock - b.stock),
    };
  }
  throw new ApiError(404, "PGRST202", `Función ${name} no simulada`);
}

// ----------------------------------------------------------------- tablas
async function table(name: string, req: Request, url: URL, isAdmin: boolean): Promise<Response> {
  const f = filtersOf(url);
  const body = req.method === "GET" || req.method === "DELETE" ? null : ((await req.json()) as Json | Json[]);
  const write = req.method !== "GET";
  if (write && !isAdmin) throw new ApiError(403, "42501", "No autorizado");

  switch (name) {
    case "categories": {
      if (req.method === "GET") {
        const rows = cats.filter((c) => (isAdmin || c.is_active) && matches(c, f)).sort((a, b) => a.position - b.position);
        return respondRows(rows, req, url);
      }
      if (req.method === "POST") {
        const b = body as Json;
        if (cats.some((c) => c.slug === b.slug)) throw new ApiError(409, "23505", "duplicate key value violates unique constraint categories_slug_key");
        cats.push({ id: uid(), description: null, position: 0, is_active: true, ...(b as object) } as Cat);
        return reply(201);
      }
      if (req.method === "PATCH") {
        cats.filter((c) => matches(c, f)).forEach((c) => Object.assign(c, body));
        return reply(204);
      }
      if (req.method === "DELETE") {
        for (const c of cats.filter((c) => matches(c, f))) {
          prods.filter((p) => p.category_id === c.id).forEach((p) => (p.category_id = null));
          cats.splice(cats.indexOf(c), 1);
        }
        return reply(204);
      }
      break;
    }
    case "products": {
      const admin = (url.searchParams.get("select") ?? "").includes("product_costs");
      if (req.method === "GET") {
        const rows = prods
          .filter((p) => (isAdmin || p.is_active) && matches(p, f))
          .sort((a, b) => a.position - b.position)
          .map(admin && isAdmin ? adminProduct : publicProduct);
        return respondRows(rows, req, url);
      }
      if (req.method === "POST") {
        const b = body as Json;
        if (prods.some((p) => p.slug === b.slug)) throw new ApiError(409, "23505", "duplicate key value violates unique constraint products_slug_key");
        const p = { ...P(uid(), null as unknown as string, "", "", 0, 0), ...(b as object), created_at: now(), updated_at: now() } as Prod;
        prods.push(p);
        return respondRows([{ id: p.id }], req, url);
      }
      if (req.method === "PATCH") {
        const rows = prods.filter((p) => matches(p, f));
        const b = body as Json;
        if (b.slug && prods.some((p) => p.slug === b.slug && !rows.includes(p))) {
          throw new ApiError(409, "23505", "duplicate key value violates unique constraint products_slug_key");
        }
        rows.forEach((p) => Object.assign(p, b, { updated_at: now() }));
        return (req.headers.get("Prefer") ?? "").includes("return=representation") ? respondRows(rows.map((p) => ({ id: p.id })), req, url) : reply(204);
      }
      if (req.method === "DELETE") {
        for (const p of prods.filter((p) => matches(p, f))) {
          prods.splice(prods.indexOf(p), 1);
          for (const i of images.filter((i) => i.product_id === p.id)) images.splice(images.indexOf(i), 1);
          items.filter((i) => i.product_id === p.id).forEach((i) => (i.product_id = null));
        }
        return reply(204);
      }
      break;
    }
    case "product_costs": {
      if (req.method === "POST") {
        const b = body as Json;
        costs.set(String(b.product_id), Number(b.unit_cost));
        return reply(201);
      }
      if (req.method === "DELETE") {
        const pid = f.find(([k]) => k === "product_id")?.[1];
        if (pid) costs.delete(pid);
        return reply(204);
      }
      break;
    }
    case "product_images": {
      if (req.method === "POST") {
        const b = body as Json;
        images.push({ id: uid(), alt: null, position: 0, ...(b as object) } as Img);
        return reply(201);
      }
      if (req.method === "PATCH") {
        images.filter((i) => matches(i, f)).forEach((i) => Object.assign(i, body));
        return reply(204);
      }
      if (req.method === "DELETE") {
        for (const i of images.filter((i) => matches(i, f))) images.splice(images.indexOf(i), 1);
        return reply(204);
      }
      break;
    }
    case "orders": {
      if (!isAdmin) throw new ApiError(403, "42501", "permission denied for table orders");
      if (req.method === "GET") {
        const rows = orders
          .filter((o) => matches(o, f))
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map(fullOrder);
        return respondRows(rows, req, url);
      }
      if (req.method === "PATCH") {
        orders.filter((o) => matches(o, f)).forEach((o) => Object.assign(o, body));
        return reply(204);
      }
      break;
    }
    case "admins":
      return respondRows(isAdmin ? [{ user_id: "demo-admin" }] : [], req, url);
  }
  throw new ApiError(405, "PGRST105", `Operación no simulada: ${req.method} ${name}`);
}

// ----------------------------------------------------------------- auth y storage
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const demoUser = { id: "demo-admin", aud: "authenticated", role: "authenticated", email: DEMO_LOGIN.email, app_metadata: {}, user_metadata: {}, created_at: now() };

function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: demoUser.id, role: "authenticated", exp, aud: "authenticated", email: demoUser.email })}.demo`;
  return { access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "demo", user: demoUser };
}

async function readAsDataUrl(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${blob.type || "image/webp"};base64,${btoa(s)}`;
}

// ----------------------------------------------------------------- entrada
export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const isAdmin = (req.headers.get("Authorization") ?? "").includes(".demo");
  await new Promise((r) => setTimeout(r, 120)); // latencia realista

  try {
    const path = url.pathname;
    if (path === "/auth/v1/token") {
      const b = (await req.json()) as Json;
      if (b.grant_type === "refresh_token" || url.searchParams.get("grant_type") === "refresh_token") return reply(200, session());
      if (String(b.email).trim().toLowerCase() !== DEMO_LOGIN.email || b.password !== DEMO_LOGIN.password) {
        return reply(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      return reply(200, session());
    }
    if (path === "/auth/v1/user") return reply(200, demoUser);
    if (path === "/auth/v1/logout") return reply(204);

    if (path.startsWith("/storage/v1/object/")) {
      if (!isAdmin) throw new ApiError(403, "42501", "No autorizado");
      const key = decodeURIComponent(path.replace(/^\/storage\/v1\/object\/product-images\/?/, ""));
      if (req.method === "POST" || req.method === "PUT") {
        // storage-js manda los Blob como multipart/form-data
        let blob: Blob | null = null;
        if ((req.headers.get("Content-Type") ?? "").includes("multipart/form-data")) {
          const form = await req.formData();
          for (const value of form.values()) if (value instanceof Blob) blob = value;
        } else {
          blob = await req.blob();
        }
        if (!blob) throw new ApiError(400, "22023", "Archivo inválido");
        uploadedImages.set(key, await readAsDataUrl(blob));
        return reply(200, { Key: `product-images/${key}` });
      }
      if (req.method === "DELETE") {
        const { prefixes } = (await req.json()) as { prefixes: string[] };
        prefixes.forEach((p) => uploadedImages.delete(p));
        return reply(200, []);
      }
    }

    const rest = path.match(/^\/rest\/v1\/(rpc\/)?([a-z_]+)$/);
    if (rest) {
      if (rest[1]) return reply(200, rpc(rest[2], (await req.json()) as Json, isAdmin));
      return await table(rest[2], req, url, isAdmin);
    }
    return reply(404, { message: `No simulado: ${path}` });
  } catch (e) {
    if (e instanceof ApiError) return reply(e.status, { code: e.code, message: e.message, details: null, hint: null });
    return reply(500, { code: "XX000", message: e instanceof Error ? e.message : "Error en la demo" });
  }
}
