-- =====================================================================
-- 0003 (opcional): datos iniciales con la compra #1 (09/11/2026).
-- Los precios de venta son PROVISORIOS: ajustalos desde el panel.
-- El costo sale del registro de inversiones.
-- =====================================================================
insert into public.categories (name, slug, position) values
  ('Mates', 'mates', 1),
  ('Accesorios', 'accesorios', 2)
on conflict (slug) do nothing;

with c as (select id, slug from public.categories)
insert into public.products (category_id, name, slug, description, price, stock, is_featured, position, is_active)
values
  ((select id from c where slug = 'mates'), 'Mate impreso en 3D', 'mate-impreso-3d',
   'Mate impreso en 3D. Liviano, fácil de limpiar y en colores a elección según stock.', 15000, 4, true, 1, false),
  ((select id from c where slug = 'accesorios'), 'Despolvillador', 'despolvillador',
   'Despolvillador para yerba: sacá el polvo antes de cebar y el mate dura más.', 12000, 3, false, 2, false),
  ((select id from c where slug = 'accesorios'), 'Cuña para mate', 'cuna-para-mate',
   'Cuña para armar la montañita de yerba de una.', 6000, 3, false, 3, false)
on conflict (slug) do nothing;

insert into public.product_costs (product_id, unit_cost)
select p.id, v.cost
from (values ('mate-impreso-3d', 9000), ('despolvillador', 7200), ('cuna-para-mate', 3500)) as v(slug, cost)
join public.products p on p.slug = v.slug
on conflict (product_id) do nothing;

-- Quedan inactivos (is_active = false) hasta que les subas foto y precio final.
