-- Tests de RLS y lógica de pedidos. Pensado para un Postgres local con stubs
-- de auth/storage (ver README). NO correr en producción.
\set ON_ERROR_STOP 1
begin;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.admins values ('00000000-0000-0000-0000-00000000000a');
update public.products set is_active = true where slug in ('mate-impreso-3d','despolvillador');

create function pg_temp.expect_error(sql text, needle text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'ESPERABA ERROR (%), no hubo: %', needle, sql;
exception when others then
  if sqlerrm like 'ESPERABA ERROR%' then raise; end if;
  if position(needle in sqlerrm) = 0 and position(needle in sqlstate) = 0 then
    raise exception 'Error distinto. Esperaba "%", obtuve: % (%)', needle, sqlerrm, sqlstate;
  end if;
  raise notice 'ok: % -> %', needle, sqlerrm;
end $$;
grant execute on function pg_temp.expect_error(text, text) to anon, authenticated;
select id as cuna_id from public.products where slug='cuna-para-mate' \gset

-- ===== anon (visitante) =====
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.products) = 2, 'anon debe ver sólo los 2 productos activos';
  assert (select count(*) from public.categories) = 2, 'anon ve categorías activas';
end $$;
select pg_temp.expect_error('select * from public.orders', 'permission denied');
select pg_temp.expect_error('select * from public.product_costs', 'permission denied');
select pg_temp.expect_error($q$insert into public.orders(channel, subtotal, total) values ('local', 0, 0)$q$, 'permission denied');
select pg_temp.expect_error($q$update public.products set price = 1$q$, 'permission denied');
select pg_temp.expect_error($q$select public.register_sale('[]','{}')$q$, 'permission denied');
select pg_temp.expect_error($q$select public.set_order_status(gen_random_uuid(), 'completed')$q$, 'permission denied');

-- pedido válido: precio sale de la base aunque el cliente mande otro
do $$ declare r jsonb; pid uuid := (select id from public.products where slug='mate-impreso-3d'); begin
  r := public.create_order(jsonb_build_array(jsonb_build_object('product_id', pid, 'quantity', 1, 'unit_price', 1),
                                             jsonb_build_object('product_id', pid, 'quantity', 1)),
        '{"name":"Ana Pérez","phone":"+54 380 4123456","delivery_method":"pickup_local","payment_method":"efectivo"}');
  assert r->>'code' = 'RDM-00001', 'código: ' || (r->>'code');
  assert (r->>'total')::numeric = 30000, 'total con precios de la base: ' || (r->>'total');
  assert (r->'items'->0->>'quantity')::int = 2, 'agrupa duplicados';
end $$;
-- validaciones
select pg_temp.expect_error($q$select public.create_order('[]', '{"name":"Ana","phone":"3804123456","delivery_method":"pickup_local"}')$q$, 'vacío');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":99}]', '{"name":"Ana","phone":"3804123456","delivery_method":"pickup_local"}')$q$, (select id from public.products where slug='mate-impreso-3d')), 'Cantidad');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":5}]', '{"name":"Ana","phone":"3804123456","delivery_method":"pickup_local"}')$q$, (select id from public.products where slug='mate-impreso-3d')), 'Sin stock');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":1}]', '{"name":"Ana","phone":"3804123456","delivery_method":"pickup_local"}')$q$, :'cuna_id'), 'no están disponibles');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":1}]', '{"name":"Ana","phone":"3804123456","delivery_method":"delivery"}')$q$, (select id from public.products where slug='despolvillador')), 'orders_delivery_requires_address');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":1}]', '{"name":"Ana","phone":"3804123456","delivery_method":"teleport"}')$q$, (select id from public.products where slug='despolvillador')), 'entrega');
select pg_temp.expect_error($q$select public.create_order('[{"product_id":"no-uuid","quantity":1}]', '{"name":"Ana","phone":"3804123456","delivery_method":"pickup_local"}')$q$, 'Formato');
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":1}]', '{"name":"Ana","phone":"<script>","delivery_method":"pickup_local"}')$q$, (select id from public.products where slug='despolvillador')), 'customer_phone');
-- rate limit por teléfono (ya hay 1 pedido; 2 más pasan, el 4° falla)
do $$ declare pid uuid := (select id from public.products where slug='despolvillador'); begin
  perform public.create_order(jsonb_build_array(jsonb_build_object('product_id', pid, 'quantity', 1)), '{"name":"Ana Pérez","phone":"+54 380 4123456","delivery_method":"pickup_local"}');
  perform public.create_order(jsonb_build_array(jsonb_build_object('product_id', pid, 'quantity', 1)), '{"name":"Ana Pérez","phone":"+54 380 4123456","delivery_method":"pickup_local"}');
end $$;
select pg_temp.expect_error(format($q$select public.create_order('[{"product_id":"%s","quantity":1}]', '{"name":"Ana Pérez","phone":"+54 380 4123456","delivery_method":"pickup_local"}')$q$, (select id from public.products where slug='despolvillador')), 'varios pedidos');

-- ===== usuario logueado que NO es admin =====
reset role; set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ begin
  assert (select count(*) from public.orders) = 0, 'no-admin no ve pedidos';
  assert (select count(*) from public.product_costs) = 0, 'no-admin no ve costos';
  assert (select count(*) from public.products) = 2, 'no-admin ve sólo activos';
end $$;
update public.products set price = 1; -- RLS: 0 filas afectadas
do $$ begin assert (select min(price) from public.products) > 1, 'no-admin no puede cambiar precios'; end $$;
select pg_temp.expect_error($q$select public.register_sale('[]','{}')$q$, 'No autorizado');
select pg_temp.expect_error($q$select public.admin_dashboard(now() - interval '1 day', now())$q$, 'No autorizado');
select pg_temp.expect_error($q$insert into public.categories(name, slug) values ('x','x')$q$, 'row-level security');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id, name) values ('product-images','x.webp')$q$, 'row-level security');

-- ===== admin =====
reset role; set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$ declare o uuid; s int; r jsonb; begin
  assert (select count(*) from public.products) = 3, 'admin ve inactivos';
  assert (select count(*) from public.orders) = 3, 'admin ve pedidos';
  -- confirmar pedido web descuenta stock
  select id into o from public.orders where code = 'RDM-00001';
  perform public.set_order_status(o, 'confirmed');
  select stock into s from public.products where slug = 'mate-impreso-3d';
  assert s = 2, 'stock tras confirmar: ' || s;
  -- completar no vuelve a descontar
  perform public.set_order_status(o, 'completed');
  assert (select stock from public.products where slug='mate-impreso-3d') = 2, 'no doble descuento';
  -- cancelar devuelve stock
  perform public.set_order_status(o, 'cancelled');
  assert (select stock from public.products where slug='mate-impreso-3d') = 4, 'cancelar devuelve stock';
  -- venta manual con precio personalizado y descuento
  r := public.register_sale(jsonb_build_array(jsonb_build_object('product_id', (select id from public.products where slug='cuna-para-mate'), 'quantity', 2, 'unit_price', 5000)),
                            '{"channel":"instagram","payment_method":"transferencia","discount":1000}');
  assert (r->>'total')::numeric = 9000, 'total venta manual: ' || (r->>'total');
  assert (select stock from public.products where slug='cuna-para-mate') = 1, 'venta manual descuenta';
  assert (select payment_status from public.orders where id = (r->>'id')::uuid) = 'paid';
  -- dashboard
  r := public.admin_dashboard(now() - interval '1 day', now() + interval '1 day');
  assert (r->>'revenue')::numeric = 9000, 'revenue: ' || (r->>'revenue');
  assert (r->>'cost')::numeric = 7000, 'cost: ' || (r->>'cost');
  assert (r->>'pending_orders')::int = 2, 'pendientes: ' || (r->>'pending_orders');
  raise notice 'dashboard: %', r;
end $$;
-- sobreventa: confirmar dos pedidos que juntos superan el stock
do $$ declare a uuid; b uuid; begin
  update public.products set stock = 1 where slug = 'despolvillador';
  -- los pedidos fallidos consumen números de secuencia: tomamos los pendientes por orden
  select id into a from public.orders where status = 'pending' order by order_number limit 1;
  select id into b from public.orders where status = 'pending' order by order_number offset 1 limit 1;
  perform public.set_order_status(a, 'confirmed');
  begin
    perform public.set_order_status(b, 'confirmed');
    raise exception 'debía fallar por stock';
  exception when others then
    assert sqlerrm like 'Stock insuficiente%', sqlerrm;
  end;
  assert (select status from public.orders where id = b) = 'pending', 'pedido sin stock queda pendiente';
end $$;
select pg_temp.expect_error($q$select public.set_order_status((select id from public.orders where status='cancelled' limit 1), 'completed')$q$, 'No se puede pasar');
-- el admin no puede tocar total/estado a mano
select pg_temp.expect_error($q$update public.orders set total = 0$q$, 'permission denied');
select pg_temp.expect_error($q$update public.orders set status = 'completed'$q$, 'permission denied');
update public.orders set payment_status = 'paid' where status = 'confirmed';
insert into storage.objects(bucket_id, name) values ('product-images','ok.webp');
insert into public.categories(name, slug) values ('Termos','termos');
reset role;
\echo 'TODOS LOS TESTS PASARON'
rollback;
