-- El archivo viaja del navegador a Storage. La referencia se valida también
-- para las inserciones directas vía PostgREST y las de la aplicación anterior.
update storage.buckets
set public = false, file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic']
where id = 'orden-fotos';

create function public.validar_foto_ingreso()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.tiene_rol('recepcion') then
    raise exception 'Solo recepción puede registrar fotos' using errcode = '42501';
  end if;

  -- Serializar el registro con el cierre de la orden.
  perform 1 from public.ordenes
  where id = new.orden_id and estado not in ('entregada','devuelta_sin_reparar')
  for share;
  if not found then
    raise exception 'La orden está cerrada o no existe';
  end if;

  if new.ruta !~ ('^' || new.orden_id::text || '/[^/]+$') or not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'orden-fotos' and o.name = new.ruta
      and o.owner_id = auth.uid()::text
      and (o.metadata->>'size')::bigint between 1 and 5242880
      and o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp','image/heic')
  ) then
    raise exception 'La foto no existe o no corresponde al ingreso';
  end if;
  return new;
end;
$$;

revoke all on function public.validar_foto_ingreso() from public, anon, authenticated;
create trigger validar_foto_ingreso before insert on public.orden_fotos
for each row execute function public.validar_foto_ingreso();

-- Una respuesta perdida no implica que haya fallado la operación. Consultar
-- ambos registros antes de limpiar una subida o terminar un borrado.
create function public.estado_foto(p_ruta text)
returns table (existe boolean, propia boolean, registrada boolean)
language sql stable security invoker
set search_path = ''
as $$
  select o.id is not null, coalesce(o.owner_id = auth.uid()::text, false),
         exists (select 1 from public.orden_fotos f where f.ruta = p_ruta)
  from (select 1) base
  left join storage.objects o on o.bucket_id = 'orden-fotos' and o.name = p_ruta
  where public.tiene_rol('recepcion');
$$;
revoke all on function public.estado_foto(text) from public, anon;
grant execute on function public.estado_foto(text) to authenticated;
