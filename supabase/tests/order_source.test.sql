-- Tests para attribution tracking (orden source)
-- Ejecutar con: psql -U postgres -d postgres -f supabase/tests/order_source.test.sql

begin;

-- Setup: insertar productos y categorías de prueba
insert into public.categories (id, name, slug) values 
  ('test-cat-1', 'Test Category', 'test-cat')
on conflict (id) do nothing;

insert into public.products (id, category_id, name, slug, price, stock) values
  ('test-prod-1', 'test-cat-1', 'Test Product', 'test-product', 1000, 10)
on conflict (id) do nothing;

-- Test 1: Crear pedido con attribution válida completa
do $$
declare
  v_result jsonb;
  v_order record;
begin
  select create_order(
    '[{"product_id": "test-prod-1", "quantity": 2}]'::jsonb,
    '{
      "name": "Test User", 
      "phone": "5493800000000",
      "delivery_method": "pickup_local",
      "address": "",
      "payment_method": null,
      "notes": "",
      "source": {
        "utm_source": "google",
        "utm_medium": "cpc",
        "utm_campaign": "verano2024",
        "referrer_domain": "google.com"
      }
    }'::jsonb
  ) into v_result;

  -- Verificar que el pedido se creó
  assert v_result->>'code' is not null, 'Test 1 failed: order code not created';
  
  -- Verificar que se guardaron los campos de attribution
  select * into v_order from public.orders where code = v_result->>'code';
  assert v_order.utm_source = 'google', 'Test 1 failed: utm_source incorrect';
  assert v_order.utm_medium = 'cpc', 'Test 1 failed: utm_medium incorrect';
  assert v_order.utm_campaign = 'verano2024', 'Test 1 failed: utm_campaign incorrect';
  assert v_order.referrer_domain = 'google.com', 'Test 1 failed: referrer_domain incorrect';
  
  raise notice 'Test 1 passed: Full attribution saved correctly';
end $$;

-- Test 2: Crear pedido con attribution parcial (solo utm_source)
do $$
declare
  v_result jsonb;
  v_order record;
begin
  select create_order(
    '[{"product_id": "test-prod-1", "quantity": 1}]'::jsonb,
    '{
      "name": "Test User 2", 
      "phone": "5493800000001",
      "delivery_method": "pickup_local",
      "address": "",
      "payment_method": null,
      "notes": "",
      "source": {
        "utm_source": "instagram",
        "utm_medium": null,
        "utm_campaign": null,
        "referrer_domain": "instagram.com"
      }
    }'::jsonb
  ) into v_result;

  select * into v_order from public.orders where code = v_result->>'code';
  assert v_order.utm_source = 'instagram', 'Test 2 failed: utm_source incorrect';
  assert v_order.utm_medium is null, 'Test 2 failed: utm_medium should be null';
  assert v_order.referrer_domain = 'instagram.com', 'Test 2 failed: referrer_domain incorrect';
  
  raise notice 'Test 2 passed: Partial attribution saved correctly';
end $$;

-- Test 3: Crear pedido sin attribution (campos opcionales)
do $$
declare
  v_result jsonb;
  v_order record;
begin
  select create_order(
    '[{"product_id": "test-prod-1", "quantity": 1}]'::jsonb,
    '{
      "name": "Test User 3", 
      "phone": "5493800000002",
      "delivery_method": "pickup_local",
      "address": "",
      "payment_method": null,
      "notes": ""
    }'::jsonb
  ) into v_result;

  select * into v_order from public.orders where code = v_result->>'code';
  assert v_order.utm_source is null, 'Test 3 failed: utm_source should be null';
  assert v_order.utm_medium is null, 'Test 3 failed: utm_medium should be null';
  assert v_order.utm_campaign is null, 'Test 3 failed: utm_campaign should be null';
  assert v_order.referrer_domain is null, 'Test 3 failed: referrer_domain should be null';
  
  raise notice 'Test 3 passed: Order created without attribution';
end $$;

-- Test 4: Validar que admin_dashboard calcula by_source correctamente
do $$
declare
  v_dashboard jsonb;
  v_by_source jsonb;
  v_google_count int;
  v_instagram_count int;
begin
  select admin_dashboard() into v_dashboard;
  v_by_source := v_dashboard->'by_source';
  
  -- Contar cuántos pedidos tienen cada source
  select count(*) into v_google_count 
    from public.orders 
    where utm_source = 'google' and status != 'cancelled';
  
  select count(*) into v_instagram_count 
    from public.orders 
    where utm_source = 'instagram' and status != 'cancelled';
  
  -- Verificar que by_source tiene al menos las keys esperadas
  assert v_by_source->>'google' is not null or v_google_count = 0, 
    'Test 4 failed: google source missing from by_source';
  assert v_by_source->>'instagram' is not null or v_instagram_count = 0, 
    'Test 4 failed: instagram source missing from by_source';
  
  raise notice 'Test 4 passed: admin_dashboard by_source aggregation works';
end $$;

-- Test 5: Validar normalización de source (máx 80 chars, caracteres permitidos)
do $$
declare
  v_result jsonb;
  v_order record;
  v_long_source text := repeat('a', 100); -- 100 caracteres
begin
  select create_order(
    '[{"product_id": "test-prod-1", "quantity": 1}]'::jsonb,
    jsonb_build_object(
      'name', 'Test User 5',
      'phone', '5493800000003',
      'delivery_method', 'pickup_local',
      'address', '',
      'payment_method', null,
      'notes', '',
      'source', jsonb_build_object(
        'utm_source', v_long_source,
        'utm_medium', 'test@invalid#chars!',
        'utm_campaign', null,
        'referrer_domain', 'test.com'
      )
    )
  ) into v_result;

  select * into v_order from public.orders where code = v_result->>'code';
  
  -- Verificar que se truncó a 80 caracteres
  assert length(v_order.utm_source) <= 80, 'Test 5 failed: utm_source not truncated';
  
  -- Verificar que se normalizaron caracteres inválidos
  assert v_order.utm_medium ~ '^[a-z0-9._-]*$', 'Test 5 failed: utm_medium has invalid chars';
  
  raise notice 'Test 5 passed: Source normalization works';
end $$;

-- Cleanup: eliminar datos de prueba
delete from public.orders where customer_name like 'Test User%';
delete from public.products where id = 'test-prod-1';
delete from public.categories where id = 'test-cat-1';

rollback; -- No commitear los cambios, solo correr los tests

raise notice 'All order_source tests completed successfully!';
