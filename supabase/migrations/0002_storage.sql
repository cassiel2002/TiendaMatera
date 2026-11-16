-- =====================================================================
-- 0002: bucket de imágenes de productos
-- Lectura pública (las fotos se ven en la tienda). Sólo admins suben,
-- reemplazan o borran. Máx. 5 MB y sólo formatos de imagen.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "product-images: admin sube"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));

create policy "product-images: admin modifica"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));

create policy "product-images: admin borra"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- Necesario para que el admin pueda borrar (Storage consulta el objeto antes).
create policy "product-images: admin lista"
  on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
