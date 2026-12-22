-- =====================================================================
-- 0005: origin tracking para pedidos
-- utm_source, utm_medium, utm_campaign y referrer_domain se guardan
-- al crear el pedido. admin_dashboard suma ventas by_source.
-- =====================================================================

-- Agregar campos de attribution a orders
alter table public.orders
  add column utm_source text check (utm_source is null or (char_length(utm_source) <= 80 and utm_source ~ '^[a-z0-9._-]+$')),
  add column utm_medium text check (utm_medium is null or (char_length(utm_medium) <= 80 and utm_medium ~ '^[a-z0-9._-]+$')),
  add column utm_campaign text check (utm_campaign is null or (char_length(utm_campaign) <= 80 and utm_campaign ~ '^[a-z0-9._-]+$')),
  add column referrer_domain text check (referrer_domain is null or (char_length(referrer_domain) <= 80 and referrer_domain ~ '^[a-z0-9._-]+$'));

create index orders_source_idx on public.orders (utm_source) where utm_source is not null;

-- Actualizar create_order para aceptar source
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
  v_source   jsonb := p_customer -> 'source';
  v_utm_source text;
  v_utm_medium text;
  v_utm_campaign text;
  v_referrer text;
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

  -- Normalizar source (sin fallar el pedido si es inválido)
  if v_source is not null and jsonb_typeof(v_source) = 'object' then
    v_utm_source := nullif(regexp_replace(lower(coalesce(v_source ->> 'utm_source', '')), '[^a-z0-9._-]', '', 'g'), '');
    v_utm_medium := nullif(regexp_replace(lower(coalesce(v_source ->> 'utm_medium', '')), '[^a-z0-9._-]', '', 'g'), '');
    v_utm_campaign := nullif(regexp_replace(lower(coalesce(v_source ->> 'utm_campaign', '')), '[^a-z0-9._-]', '', 'g'), '');
    v_referrer := nullif(regexp_replace(lower(coalesce(v_source ->> 'referrer_domain', '')), '[^a-z0-9._-]', '', 'g'), '');
    
    if char_length(v_utm_source) > 80 then v_utm_source := null; end if;
    if char_length(v_utm_medium) > 80 then v_utm_medium := null; end if;
    if char_length(v_utm_campaign) > 80 then v_utm_campaign := null; end if;
    if char_length(v_referrer) > 80 then v_referrer := null; end if;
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
                             delivery_address, notes, payment_method, subtotal, discount, total,
                             utm_source, utm_medium, utm_campaign, referrer_domain)
  values ('pending', 'web', v_name, v_phone, v_delivery,
          case when v_delivery = 'delivery' then v_address end, v_notes, v_payment,
          v_subtotal, 0, v_subtotal,
          v_utm_source, v_utm_medium, v_utm_campaign, v_referrer)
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

-- Actualizar admin_dashboard para incluir by_source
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
    'by_source', coalesce((
      select jsonb_agg(jsonb_build_object('source', s.source, 'revenue', s.revenue, 'orders', s.orders) order by s.revenue desc)
      from (
        select coalesce(utm_source, 'directo') as source, sum(total) as revenue, count(*) as orders 
        from sold 
        group by utm_source
      ) s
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
