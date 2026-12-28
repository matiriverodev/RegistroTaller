-- Filtrar antes de que PostgREST aplique el rango y el límite de filas.
-- strpos trata %, _ y otros caracteres como texto literal.
create function public.buscar_ordenes(p_texto text default '', p_estado public.estado_orden default null)
returns setof public.ordenes
language sql stable security invoker
set search_path = ''
as $$
  select o.*
  from public.ordenes o
  join public.clientes c on c.id = o.cliente_id
  join public.equipos e on e.id = o.equipo_id
  cross join (select lower(btrim(coalesce(p_texto, ''))) as q) filtro
  where (p_estado is null or o.estado = p_estado)
    and (q = ''
      or (q ~ '^[0-9]+$' and o.numero::text = ltrim(q, '0'))
      or strpos(lower(e.numero_serie), q) > 0
      or strpos(lower(e.codigo_interno), q) > 0
      or strpos(lower(c.nombre), q) > 0
      or strpos(lower(c.telefono), q) > 0)
  order by o.numero desc;
$$;

create function public.buscar_clientes(p_texto text)
returns setof public.clientes
language sql stable security invoker
set search_path = ''
as $$
  select c.*
  from public.clientes c
  cross join (select lower(btrim(p_texto)) as q) filtro
  where q <> '' and (strpos(lower(c.nombre), q) > 0 or strpos(lower(c.telefono), q) > 0)
  order by c.nombre, c.id;
$$;

revoke all on function public.buscar_ordenes(text, public.estado_orden), public.buscar_clientes(text) from public, anon;
grant execute on function public.buscar_ordenes(text, public.estado_orden), public.buscar_clientes(text) to authenticated;
