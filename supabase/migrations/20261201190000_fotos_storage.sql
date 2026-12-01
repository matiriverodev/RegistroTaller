-- Bucket privado para las fotos de las órdenes y políticas de Storage.
-- Las rutas tienen el formato "<orden_id>/<archivo>", igual que orden_fotos.ruta.

insert into storage.buckets (id, name, public)
values ('orden-fotos', 'orden-fotos', false)
on conflict (id) do nothing;

-- Todo el personal activo puede ver las fotos.
create policy "orden_fotos_storage_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'orden-fotos'
    and (select public.es_personal())
  );

-- Recepción sube fotos solo dentro de carpetas de órdenes abiertas.
create policy "orden_fotos_storage_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'orden-fotos'
    and (select public.tiene_rol('recepcion'))
    and exists (
      select 1 from public.ordenes o
      where o.id::text = (storage.foldername(name))[1]
        and o.estado not in ('entregada', 'devuelta_sin_reparar')
    )
  );

-- Recepción borra fotos de órdenes abiertas.
create policy "orden_fotos_storage_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'orden-fotos'
    and (select public.tiene_rol('recepcion'))
    and exists (
      select 1 from public.ordenes o
      where o.id::text = (storage.foldername(name))[1]
        and o.estado not in ('entregada', 'devuelta_sin_reparar')
    )
  );
