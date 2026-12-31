-- Una fila por orden y grupo. El resumen y el detalle comparten filtros y permisos.
create function public.ordenes_panel(p_desde date, p_hasta date, p_plazos jsonb default '{}')
returns table(grupo text, orden_id uuid, numero bigint, cliente text, estado public.estado_orden,
              fecha timestamptz, horas numeric, importe numeric)
language plpgsql stable security invoker set search_path = '' as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
  inicio timestamptz := p_desde::timestamp at time zone zona;
  fin timestamptz := (p_hasta + 1)::timestamp at time zone zona;
  dia timestamptz := p_hasta::timestamp at time zone zona;
  mes timestamptz := date_trunc('month',p_hasta::timestamp) at time zone zona;
begin
  if not public.tiene_rol('admin') then
    raise exception 'Solo administración puede consultar el panel' using errcode='42501';
  end if;
  if p_desde is null or p_hasta is null or p_desde > p_hasta then
    raise exception 'Revisá las fechas del período';
  end if;

  return query
  with abiertas as (
    select o.id, o.estado::text as etapa, h.fecha as entrada,
      extract(epoch from (now()-h.fecha))/3600 as permanencia,
      case when o.estado='esperando_aprobacion' then (
        select p.respuesta::text from public.presupuestos p
        where p.orden_id=o.id order by p.version desc limit 1
      ) end as respuesta
    from public.ordenes o
    cross join lateral (
      select e.fecha from public.historial_estados e where e.orden_id=o.id
      order by e.fecha desc,e.id desc limit 1
    ) h
    where o.estado not in ('entregada','devuelta_sin_reparar')
  ), caja as (
    select c.orden_id, c.fecha, c.importe, coalesce(r.concepto,c.concepto)='sena' as sena
    from public.cobros c left join public.cobros r on r.id=c.revierte
    where c.fecha>=least(inicio,mes) and c.fecha<fin
  ), filas as (
    select g.clave,a.id,a.entrada,a.permanencia,null::numeric as monto
    from abiertas a
    cross join lateral (values
      (a.etapa),
      (a.respuesta),
      (case when a.permanencia > (p_plazos->>a.etapa)::numeric then 'demora_'||a.etapa end)
    ) g(clave) where g.clave is not null
    union all
    select 'ingresos',o.id,o.creado_en,null,null from public.ordenes o
    where o.creado_en>=inicio and o.creado_en<fin
    union all
    select e.estado_nuevo::text,e.orden_id,e.fecha,
      extract(epoch from (e.fecha-o.creado_en))/3600,null
    from public.historial_estados e join public.ordenes o on o.id=e.orden_id
    where e.fecha>=inicio and e.fecha<fin and e.estado_nuevo in ('entregada','devuelta_sin_reparar')
    union all
    select g.clave,c.orden_id,max(c.fecha),null,sum(c.importe)
    from caja c cross join lateral (values
      ('dia',c.fecha>=dia), ('mes',c.fecha>=mes),
      ('periodo',c.fecha>=inicio), ('senas',c.fecha>=inicio and c.sena)
    ) g(clave,incluir) where g.incluir group by g.clave,c.orden_id
    union all
    select 'deuda',s.orden_id,null,null,s.saldo
    from public.saldos_ordenes s where s.saldo>0
  )
  select f.clave,o.id,o.numero,c.nombre,o.estado,f.entrada,f.permanencia,f.monto
  from filas f join public.ordenes o on o.id=f.id join public.clientes c on c.id=o.cliente_id;
end;
$$;

create function public.resumen_panel(p_desde date,p_hasta date,p_plazos jsonb default '{}')
returns table(grupo text,cantidad bigint,importe numeric,mediana_horas double precision,mayor_espera numeric)
language sql stable security invoker set search_path = '' as $$
  select f.grupo,count(*),coalesce(sum(f.importe),0),
    percentile_cont(0.5) within group (order by f.horas::double precision),max(f.horas)
  from public.ordenes_panel(p_desde,p_hasta,p_plazos) f group by f.grupo
$$;
revoke all on function public.ordenes_panel(date,date,jsonb), public.resumen_panel(date,date,jsonb) from public,anon;
grant execute on function public.ordenes_panel(date,date,jsonb), public.resumen_panel(date,date,jsonb) to authenticated;
