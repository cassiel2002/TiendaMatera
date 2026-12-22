-- Función para eliminar pedidos cancelados (solo staff)
-- Solo permite eliminar si status = 'cancelled'

create or replace function public.delete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  -- Verificar que el pedido exista y esté cancelado
  select status into v_status
  from public.orders
  where id = p_order_id;

  if v_status is null then
    raise exception 'ORDER_NOT_FOUND' using hint = 'El pedido no existe';
  end if;

  if v_status != 'cancelled' then
    raise exception 'ORDER_NOT_CANCELLED' using hint = 'Solo se pueden eliminar pedidos cancelados';
  end if;

  -- Eliminar los items del pedido (cascada automática por FK)
  -- Eliminar el pedido
  delete from public.orders where id = p_order_id;
end;
$$;

-- Permitir a usuarios autenticados (staff) ejecutar esta función
grant execute on function public.delete_order to authenticated;

comment on function public.delete_order is 
  'Elimina un pedido cancelado. Solo funciona si el pedido está en estado cancelled.';
