-- =====================================================================
-- Rincón del Mate — Tienda matera
-- 0001: esquema, seguridad (RLS) y funciones de negocio
--
-- Ejecutar en Supabase > SQL Editor (una sola vez, en orden: 0001, 0002, 0003).
-- Principio: el navegador sólo usa la clave pública. Toda regla de negocio
-- (precios, stock, permisos) se valida acá, en la base, nunca en el frontend.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.order_status   as enum ('pending', 'confirmed', 'completed', 'cancelled');
create type public.order_channel  as enum ('web', 'whatsapp', 'instagram', 'local', 'other');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.delivery_method as enum ('pickup_local', 'pickup_capital', 'delivery');

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Administradores
-- Los usuarios se crean a mano en Supabase > Authentication y luego se
-- agregan a esta tabla. Ser "usuario logueado" NO da permisos por sí solo.
-- ---------------------------------------------------------------------
create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins where user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  description text check (description is null or char_length(description) <= 500),
  position    integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid references public.categories (id) on delete set null,
  name             text not null check (char_length(btrim(name)) between 1 and 120),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140),
  description      text check (description is null or char_length(description) <= 4000),
  price            numeric(12, 2) not null check (price >= 0),
  compare_at_price numeric(12, 2) check (compare_at_price is null or compare_at_price > price),
  stock            integer not null default 0 check (stock >= 0),
  sku              text unique check (sku is null or char_length(sku) <= 60),
  is_active        boolean not null default true,
  is_featured      boolean not null default false,
  position         integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index products_category_idx on public.products (category_id);
create index products_active_idx   on public.products (is_active, position);

-- Costo de compra: tabla aparte para que nunca sea visible al público
-- (RLS filtra filas, no columnas).
create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  unit_cost  numeric(12, 2) not null check (unit_cost >= 0),
  updated_at timestamptz not null default now()
);

create table public.product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path       text not null check (char_length(path) <= 300),
  alt        text check (alt is null or char_length(alt) <= 200),
  position   integer not null default 0,
  created_at timestamptz not null default now()
);

create index product_images_product_idx on public.product_images (product_id, position);

-- ---------------------------------------------------------------------
-- Pedidos y ventas
-- Un pedido web nace "pending" (sin descontar stock). Al confirmarlo o
-- completarlo desde el panel se descuenta el stock. Una venta manual
-- nace "completed" y descuenta stock en el acto.
-- Los campos payment_* quedan listos para una futura pasarela de pago.
-- ---------------------------------------------------------------------
create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      bigint generated always as identity unique,
  code              text generated always as ('RDM-' || lpad(order_number::text, 5, '0')) stored unique,
  status            public.order_status not null default 'pending',
  channel           public.order_channel not null default 'web',
  customer_name     text check (customer_name is null or char_length(btrim(customer_name)) between 2 and 80),
  customer_phone    text check (customer_phone is null or customer_phone ~ '^[0-9+() -]{6,25}$'),
  delivery_method   public.delivery_method,
  delivery_address  text check (delivery_address is null or char_length(delivery_address) <= 300),
  notes             text check (notes is null or char_length(notes) <= 500),
  payment_method    text check (payment_method is null or payment_method in ('efectivo', 'transferencia', 'mercadopago', 'tarjeta', 'otro')),
  payment_status    public.payment_status not null default 'unpaid',
  payment_provider  text check (payment_provider is null or char_length(payment_provider) <= 40),
  payment_reference text check (payment_reference is null or char_length(payment_reference) <= 120),
  subtotal          numeric(12, 2) not null check (subtotal >= 0),
  discount          numeric(12, 2) not null default 0 check (discount >= 0),
  total             numeric(12, 2) not null check (total >= 0),
  stock_applied     boolean not null default false,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  confirmed_at      timestamptz,
  completed_at      timestamptz,
  cancelled_at      timestamptz,
  constraint orders_total_matches check (total = subtotal - discount),
  constraint orders_web_requires_customer check (
    channel <> 'web' or (customer_name is not null and customer_phone is not null and delivery_method is not null)
  ),
  constraint orders_delivery_requires_address check (
    delivery_method is distinct from 'delivery' or (delivery_address is not null and char_length(btrim(delivery_address)) >= 5)
  )
);

create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_created_idx        on public.orders (created_at desc);
create index orders_phone_created_idx  on public.orders (customer_phone, created_at desc);

create table public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  product_id   uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price   numeric(12, 2) not null check (unit_price >= 0),
  unit_cost    numeric(12, 2) check (unit_cost is null or unit_cost >= 0),
  quantity     integer not null check (quantity between 1 and 999),
  line_total   numeric(12, 2) generated always as (unit_price * quantity) stored
);

create index order_items_order_idx   on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- updated_at automático
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger product_costs_updated_at before update on public.product_costs
  for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.admins         enable row level security;
alter table public.categories     enable row level security;
alter table public.products       enable row level security;
alter table public.product_costs  enable row level security;
alter table public.product_images enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;

-- Permisos explícitos (no dependemos de los "default privileges" del proyecto)
revoke all on public.admins, public.categories, public.products, public.product_costs,
              public.product_images, public.orders, public.order_items
  from anon, authenticated;

grant select on public.categories, public.products, public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.product_images to authenticated;
grant select, insert, update, delete on public.product_costs to authenticated;
grant select on public.admins to authenticated;
grant select on public.orders, public.order_items to authenticated;
-- Los pedidos sólo se crean y cambian de estado vía funciones (stock consistente).
-- El admin puede editar directamente sólo estos campos:
grant update (customer_name, customer_phone, delivery_method, delivery_address, notes,
              payment_method, payment_status, payment_provider, payment_reference)
  on public.orders to authenticated;

-- admins: cada uno ve sólo su fila (sirve para que el panel sepa si es admin)
create policy "admins: ver la propia fila" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- categorías
create policy "categorias: lectura pública de activas" on public.categories
  for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "categorias: admin inserta" on public.categories
  for insert to authenticated with check ((select public.is_admin()));
create policy "categorias: admin modifica" on public.categories
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "categorias: admin borra" on public.categories
  for delete to authenticated using ((select public.is_admin()));

-- productos
create policy "productos: lectura pública de activos" on public.products
  for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "productos: admin inserta" on public.products
  for insert to authenticated with check ((select public.is_admin()));
create policy "productos: admin modifica" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "productos: admin borra" on public.products
  for delete to authenticated using ((select public.is_admin()));

-- costos: sólo admin
create policy "costos: sólo admin" on public.product_costs
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- imágenes
create policy "imagenes: lectura pública de productos activos" on public.product_images
  for select to anon, authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.products p where p.id = product_id and p.is_active)
  );
create policy "imagenes: admin inserta" on public.product_images
  for insert to authenticated with check ((select public.is_admin()));
create policy "imagenes: admin modifica" on public.product_images
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "imagenes: admin borra" on public.product_images
  for delete to authenticated using ((select public.is_admin()));

-- pedidos: sólo admin
create policy "pedidos: admin lee" on public.orders
  for select to authenticated using ((select public.is_admin()));
create policy "pedidos: admin modifica campos permitidos" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "items: admin lee" on public.order_items
  for select to authenticated using ((select public.is_admin()));

-- =====================================================================
-- Funciones de negocio
-- =====================================================================

-- Normaliza y valida la lista de ítems: [{ "product_id": uuid, "quantity": int }]
-- Agrupa duplicados. Lanza error si el formato es inválido.
create or replace function public._parse_items(p_items jsonb, p_max_lines int, p_max_qty int)
returns table (product_id uuid, quantity int, unit_price numeric)
language plpgsql
set search_path = ''
as $$
declare
  v_len int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Formato de ítems inválido' using errcode = '22023';
  end if;
  v_len := jsonb_array_length(p_items);
  if v_len = 0 then
    raise exception 'El pedido está vacío' using errcode = '22023';
  end if;
  if v_len > p_max_lines then
    raise exception 'Demasiados productos en un mismo pedido (máximo %)', p_max_lines using errcode = '22023';
  end if;

  return query
  with raw as (
    select
      (e ->> 'product_id')::uuid as pid,
      (e ->> 'quantity')::int    as qty,
      case when e ? 'unit_price' and e ->> 'unit_price' is not null
           then (e ->> 'unit_price')::numeric end as price
    from jsonb_array_elements(p_items) as e
  )
  select r.pid, sum(r.qty)::int, max(r.price)
  from raw r
  group by r.pid;

  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where (e ->> 'product_id') is null
       or (e ->> 'quantity') is null
       or (e ->> 'quantity')::int < 1
       or (e ->> 'quantity')::int > p_max_qty
  ) then
    raise exception 'Cantidad inválida (entre 1 y %)', p_max_qty using errcode = '22023';
  end if;
exception
  when invalid_text_representation then
    raise exception 'Formato de ítems inválido' using errcode = '22023';
end;
$$;

-- Aplica (-1) o revierte (+1) el stock de un pedido. Bloquea las filas
-- de producto para evitar sobreventa con pedidos simultáneos.
create or replace function public._apply_order_stock(p_order_id uuid, p_direction int)
returns void
language plpgsql
set search_path = ''
as $$
declare
  r record;
  v_stock int;
begin
  for r in
    select oi.product_id, oi.product_name, sum(oi.quantity)::int as qty
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id is not null
    group by oi.product_id, oi.product_name
    order by oi.product_id  -- orden fijo: evita deadlocks
  loop
    select p.stock into v_stock from public.products p where p.id = r.product_id for update;
    if not found then
      continue; -- producto eliminado: no hay stock que mover
    end if;
    if p_direction < 0 and v_stock < r.qty then
      raise exception 'Stock insuficiente para "%": hay %, se necesitan %', r.product_name, v_stock, r.qty
        using errcode = 'P0001';
    end if;
    update public.products set stock = stock + (p_direction * r.qty) where id = r.product_id;
  end loop;

  update public.orders set stock_applied = (p_direction < 0) where id = p_order_id;
end;
$$;

-- ---------------------------------------------------------------------
-- create_order: pedido desde la web (público).
-- Los precios se toman de la base, nunca del navegador.
-- Incluye límites anti-abuso básicos.
-- ---------------------------------------------------------------------
create or replace function public.create_order(p_items jsonb, p_customer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name     text := nullif(btrim(p_customer ->> 'name'), '');
  v_phone    text := nullif(regexp_replace(coalesce(p_customer ->> 'phone', ''), '\s+', ' ', 'g'), '');
  v_delivery public.delivery_method;
  v_address  text := nullif(btrim(p_customer ->> 'address'), '');
  v_notes    text := nullif(btrim(p_customer ->> 'notes'), '');
  v_payment  text := nullif(btrim(p_customer ->> 'payment_method'), '');
  v_order_id uuid;
  v_code     text;
  v_subtotal numeric(12, 2);
  v_missing  text;
  v_nostock  text;
begin
  if p_customer is null or jsonb_typeof(p_customer) <> 'object' then
    raise exception 'Datos de contacto inválidos' using errcode = '22023';
  end if;

  begin
    v_delivery := (p_customer ->> 'delivery_method')::public.delivery_method;
  exception when invalid_text_representation then
    raise exception 'Forma de entrega inválida' using errcode = '22023';
  end;

  if v_name is null or v_phone is null or v_delivery is null then
    raise exception 'Faltan nombre, teléfono o forma de entrega' using errcode = '22023';
  end if;
  if v_payment is not null and v_payment not in ('efectivo', 'transferencia') then
    raise exception 'Medio de pago no disponible' using errcode = '22023';
  end if;

  -- Anti-abuso: por teléfono y global
  if (select count(*) from public.orders o
      where o.customer_phone = v_phone and o.created_at > now() - interval '15 minutes') >= 3 then
    raise exception 'Ya recibimos varios pedidos con este teléfono. Escribinos por WhatsApp.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.orders o
      where o.channel = 'web' and o.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Hay mucha demanda en este momento. Probá de nuevo en un minuto.' using errcode = 'P0001';
  end if;

  create temporary table if not exists _req_items (product_id uuid, quantity int, unit_price numeric) on commit drop;
  truncate _req_items;
  insert into _req_items (product_id, quantity)
    select i.product_id, i.quantity from public._parse_items(p_items, 30, 50) i;

  select string_agg(r.product_id::text, ', ') into v_missing
  from _req_items r
  left join public.products p on p.id = r.product_id and p.is_active
  where p.id is null;
  if v_missing is not null then
    raise exception 'Algunos productos ya no están disponibles. Actualizá el carrito.' using errcode = 'P0001';
  end if;

  select string_agg(p.name || ' (quedan ' || p.stock || ')', ', ') into v_nostock
  from _req_items r join public.products p on p.id = r.product_id
  where r.quantity > p.stock;
  if v_nostock is not null then
    raise exception 'Sin stock suficiente: %', v_nostock using errcode = 'P0001';
  end if;

  select coalesce(sum(p.price * r.quantity), 0) into v_subtotal
  from _req_items r join public.products p on p.id = r.product_id;

  insert into public.orders (status, channel, customer_name, customer_phone, delivery_method,
                             delivery_address, notes, payment_method, subtotal, discount, total)
  values ('pending', 'web', v_name, v_phone, v_delivery,
          case when v_delivery = 'delivery' then v_address end, v_notes, v_payment,
          v_subtotal, 0, v_subtotal)
  returning id, code into v_order_id, v_code;

  insert into public.order_items (order_id, product_id, product_name, unit_price, unit_cost, quantity)
  select v_order_id, p.id, p.name, p.price, pc.unit_cost, r.quantity
  from _req_items r
  join public.products p on p.id = r.product_id
  left join public.product_costs pc on pc.product_id = p.id;

  return jsonb_build_object(
    'code', v_code,
    'total', v_subtotal,
    'items', (
      select jsonb_agg(jsonb_build_object(
               'name', oi.product_name, 'quantity', oi.quantity,
               'unit_price', oi.unit_price, 'line_total', oi.line_total)
             order by oi.product_name)
      from public.order_items oi where oi.order_id = v_order_id
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
-- register_sale: venta manual desde el panel (local, Instagram, etc.).
-- Permite precio unitario personalizado y descuento. Descuenta stock.
-- ---------------------------------------------------------------------
create or replace function public.register_sale(p_items jsonb, p_sale jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_code     text;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := coalesce(nullif(p_sale ->> 'discount', '')::numeric, 0);
  v_channel  public.order_channel := coalesce(nullif(p_sale ->> 'channel', ''), 'local')::public.order_channel;
  v_paid     boolean := coalesce((p_sale ->> 'paid')::boolean, true);
  v_missing  text;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if v_channel = 'web' then
    raise exception 'Las ventas manuales no pueden usar el canal web' using errcode = '22023';
  end if;

  create temporary table if not exists _sale_items (product_id uuid, quantity int, unit_price numeric) on commit drop;
  truncate _sale_items;
  insert into _sale_items select * from public._parse_items(p_items, 100, 999);

  if exists (select 1 from _sale_items where unit_price is not null and unit_price < 0) then
    raise exception 'Precio inválido' using errcode = '22023';
  end if;

  select string_agg(r.product_id::text, ', ') into v_missing
  from _sale_items r left join public.products p on p.id = r.product_id
  where p.id is null;
  if v_missing is not null then
    raise exception 'Producto inexistente' using errcode = '22023';
  end if;

  select coalesce(sum(coalesce(r.unit_price, p.price) * r.quantity), 0) into v_subtotal
  from _sale_items r join public.products p on p.id = r.product_id;

  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'El descuento no puede superar el subtotal' using errcode = '22023';
  end if;

  insert into public.orders (status, channel, customer_name, customer_phone, notes, payment_method,
                             payment_status, subtotal, discount, total, created_by, confirmed_at, completed_at)
  values ('completed', v_channel,
          nullif(btrim(p_sale ->> 'customer_name'), ''),
          nullif(btrim(p_sale ->> 'customer_phone'), ''),
          nullif(btrim(p_sale ->> 'notes'), ''),
          nullif(btrim(p_sale ->> 'payment_method'), ''),
          case when v_paid then 'paid'::public.payment_status else 'unpaid'::public.payment_status end,
          v_subtotal, v_discount, v_subtotal - v_discount, auth.uid(), now(), now())
  returning id, code into v_order_id, v_code;

  insert into public.order_items (order_id, product_id, product_name, unit_price, unit_cost, quantity)
  select v_order_id, p.id, p.name, coalesce(r.unit_price, p.price), pc.unit_cost, r.quantity
  from _sale_items r
  join public.products p on p.id = r.product_id
  left join public.product_costs pc on pc.product_id = p.id;

  perform public._apply_order_stock(v_order_id, -1);

  return jsonb_build_object('id', v_order_id, 'code', v_code, 'total', v_subtotal - v_discount);
end;
$$;

-- ---------------------------------------------------------------------
-- set_order_status: cambia el estado y mantiene el stock coherente.
--   pending   -> confirmed | completed | cancelled
--   confirmed -> completed | cancelled
--   completed -> cancelled (devuelve stock)
-- ---------------------------------------------------------------------
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido inexistente' using errcode = 'P0002';
  end if;

  if v_order.status = p_status then
    return v_order;
  end if;

  if not (
    (v_order.status = 'pending'   and p_status in ('confirmed', 'completed', 'cancelled')) or
    (v_order.status = 'confirmed' and p_status in ('completed', 'cancelled')) or
    (v_order.status = 'completed' and p_status = 'cancelled')
  ) then
    raise exception 'No se puede pasar de % a %', v_order.status, p_status using errcode = '22023';
  end if;

  if p_status in ('confirmed', 'completed') and not v_order.stock_applied then
    perform public._apply_order_stock(p_order_id, -1);
  elsif p_status = 'cancelled' and v_order.stock_applied then
    perform public._apply_order_stock(p_order_id, +1);
  end if;

  update public.orders set
    status       = p_status,
    confirmed_at = case when p_status in ('confirmed', 'completed') then coalesce(confirmed_at, now()) else confirmed_at end,
    completed_at = case when p_status = 'completed' then now() else completed_at end,
    cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- ---------------------------------------------------------------------
-- admin_dashboard: métricas para el panel en un rango de fechas.
-- Cuenta como venta lo confirmado o completado.
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  with sold as (
    select o.* from public.orders o
    where o.status in ('confirmed', 'completed')
      and coalesce(o.confirmed_at, o.created_at) >= p_from
      and coalesce(o.confirmed_at, o.created_at) <  p_to
  ),
  sold_items as (
    select oi.* from public.order_items oi join sold s on s.id = oi.order_id
  )
  select jsonb_build_object(
    'revenue',        coalesce((select sum(total) from sold), 0),
    'orders',         (select count(*) from sold),
    'units',          coalesce((select sum(quantity) from sold_items), 0),
    'avg_ticket',     coalesce((select round(avg(total), 2) from sold), 0),
    'cost',           coalesce((select sum(coalesce(unit_cost, 0) * quantity) from sold_items), 0),
    'items_without_cost', (select count(*) from sold_items where unit_cost is null),
    'pending_orders', (select count(*) from public.orders where status = 'pending'),
    'by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'revenue', d.revenue, 'orders', d.orders) order by d.day)
      from (
        select (coalesce(confirmed_at, created_at) at time zone 'America/Argentina/Buenos_Aires')::date as day,
               sum(total) as revenue, count(*) as orders
        from sold group by 1
      ) d
    ), '[]'::jsonb),
    'by_channel', coalesce((
      select jsonb_agg(jsonb_build_object('channel', c.channel, 'revenue', c.revenue, 'orders', c.orders) order by c.revenue desc)
      from (select channel, sum(total) as revenue, count(*) as orders from sold group by channel) c
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(t order by t.units desc)
      from (
        select product_name as name, sum(quantity) as units, sum(line_total) as revenue
        from sold_items group by product_name order by sum(quantity) desc limit 5
      ) t
    ), '[]'::jsonb),
    'low_stock', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'stock', p.stock) order by p.stock, p.name)
      from public.products p where p.is_active and p.stock <= 2
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- Permisos de ejecución: nada es público salvo lo explícito
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb) to anon, authenticated;
grant execute on function public.register_sale(jsonb, jsonb) to authenticated;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.admin_dashboard(timestamptz, timestamptz) to authenticated;
