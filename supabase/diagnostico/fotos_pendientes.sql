-- Solo lectura. Ejecutar con acceso administrativo a Storage y a orden_fotos.
-- Excluir cargas recientes que aún pueden estar registrándose. Revisar cada
-- caso antes de limpiar por la API de Storage, nunca borrando storage.objects.
with objetos as (
  select id, name, created_at from storage.objects where bucket_id = 'orden-fotos'
)
select case when f.id is null then 'archivo sin referencia'
            when o.id is null then 'referencia sin archivo'
            else 'ruta de otra orden' end as incidencia,
       f.id as foto_id, o.id as objeto_id, f.orden_id, coalesce(o.created_at,f.creado_en) as fecha
from objetos o full join public.orden_fotos f on f.ruta = o.name
where (f.id is null and o.created_at < now() - interval '15 minutes')
   or o.id is null
   or (f.id is not null and split_part(f.ruta,'/',1) <> f.orden_id::text)
order by fecha;
