-- El último asiento es la asignación vigente. No se modifica la orden al reasignar.
create table public.asignaciones (
  id bigint generated always as identity primary key,
  orden_id uuid not null references public.ordenes(id),
  anterior uuid references public.perfiles(id),
  tecnico uuid not null references public.perfiles(id),
  autor uuid not null references public.perfiles(id),
  fecha timestamptz not null default clock_timestamp(),
  check (tecnico is distinct from anterior)
);
create index asignaciones_orden_version on public.asignaciones(orden_id,id desc);
alter table public.asignaciones enable row level security;
revoke all on public.asignaciones from public,anon,authenticated;
grant select on public.asignaciones to authenticated;
create policy asignaciones_lectura on public.asignaciones for select to authenticated
  using ((select public.es_personal()));

create function public.asignar_tecnico(p_orden uuid,p_tecnico uuid,p_version bigint)
returns bigint language plpgsql security definer set search_path='' as $$
declare
  etapa public.estado_orden;
  previa public.asignaciones;
  nueva bigint;
begin
  if not public.es_personal() then
    raise exception 'Se requiere un perfil activo' using errcode='42501';
  end if;
  -- El mismo bloqueo que usa cambiar_estado_orden evita carreras con el cierre.
  select estado into etapa from public.ordenes where id=p_orden for update;
  if not found or etapa in ('entregada','devuelta_sin_reparar') then
    raise exception 'Solo se pueden asignar órdenes abiertas';
  end if;
  select * into previa from public.asignaciones where orden_id=p_orden order by id desc limit 1;
  if p_version is distinct from coalesce(previa.id,0) then
    raise exception 'Otra persona cambió la asignación. Actualizá la orden antes de continuar.';
  end if;
  if not public.tiene_rol('recepcion') and
     (previa.id is not null or p_tecnico is distinct from auth.uid() or not public.tiene_rol('tecnico')) then
    raise exception 'Solo podés tomar una orden sin asignar' using errcode='42501';
  end if;
  perform 1 from public.perfiles where id=p_tecnico and activo and rol in ('tecnico','admin') for share;
  if not found then raise exception 'Elegí un técnico activo'; end if;
  if previa.tecnico=p_tecnico then raise exception 'La orden ya está a cargo de esa persona'; end if;
  insert into public.asignaciones(orden_id,anterior,tecnico,autor)
    values(p_orden,previa.tecnico,p_tecnico,auth.uid()) returning id into nueva;
  return nueva;
end;
$$;

-- Si nadie la tomó antes, iniciar el diagnóstico asigna la orden en la misma transacción.
create function public.responsable_diagnostico()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  actual uuid;
begin
  select tecnico into actual from public.asignaciones where orden_id=new.id order by id desc limit 1;
  if actual is null then
    perform public.asignar_tecnico(new.id,auth.uid(),0);
  else
    perform 1 from public.perfiles where id=actual and activo and rol in ('tecnico','admin') for share;
    if not found then raise exception 'Reasigná la orden a un técnico activo antes del diagnóstico'; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.responsable_diagnostico() from public,anon,authenticated;
create trigger ordenes_responsable_diagnostico before update of estado on public.ordenes
for each row when (new.estado='en_diagnostico' and old.estado is distinct from new.estado)
execute function public.responsable_diagnostico();

create view public.responsables_ordenes with (security_invoker=true) as
select o.id as orden_id, o.estado not in ('entregada','devuelta_sin_reparar') as abierta,
       a.id as version, a.tecnico, p.nombre,
       (a.id is not null and (not p.activo or p.rol not in ('tecnico','admin'))) as reasignar,
       extract(epoch from (primera.fecha-o.creado_en))/3600 as horas_primera
from public.ordenes o
left join lateral (select id,tecnico from public.asignaciones where orden_id=o.id order by id desc limit 1) a on true
left join public.perfiles p on p.id=a.tecnico
left join lateral (select fecha from public.asignaciones where orden_id=o.id order by id limit 1) primera on true;
revoke all on public.responsables_ordenes from public,anon,authenticated;
grant select on public.responsables_ordenes to authenticated;

create function public.filtrar_responsables(p_filtro text)
returns setof public.responsables_ordenes language sql stable security invoker set search_path='' as $$
  select r.* from public.responsables_ordenes r where
    case p_filtro
      when '' then true
      when 'mis' then r.tecnico=auth.uid()
      when 'sin' then r.abierta and r.tecnico is null
      when 'reasignar' then r.abierta and r.reasignar
      else r.tecnico::text=p_filtro
    end
$$;

create function public.buscar_ordenes_tecnico(p_texto text,p_filtro text,p_estado public.estado_orden default null,p_abiertas boolean default false)
returns setof public.ordenes language sql stable security invoker set search_path='' as $$
  select o.* from public.buscar_ordenes(p_texto,p_estado) o
  join public.filtrar_responsables(p_filtro) r on r.orden_id=o.id
  where not p_abiertas or r.abierta
$$;

-- Los filtros de responsable se aplican antes de agregar y paginar.
create function public.detalle_panel_tecnico(p_desde date,p_hasta date,p_plazos jsonb,p_filtro text)
returns table(grupo text, orden_id uuid, numero bigint, cliente text, estado public.estado_orden,
              fecha timestamptz, horas numeric, importe numeric)
language sql stable security invoker set search_path='' as $$
  select f.* from public.ordenes_panel(p_desde,p_hasta,p_plazos) f
  join public.filtrar_responsables(p_filtro) r on r.orden_id=f.orden_id
$$;

create function public.resumen_panel_tecnico(p_desde date,p_hasta date,p_plazos jsonb,p_filtro text)
returns table(grupo text,cantidad bigint,importe numeric,mediana_horas double precision,mayor_espera numeric)
language sql stable security invoker set search_path='' as $$
  select f.grupo,count(*),coalesce(sum(f.importe),0),
    percentile_cont(0.5) within group (order by f.horas::double precision),max(f.horas)
  from public.detalle_panel_tecnico(p_desde,p_hasta,p_plazos,p_filtro) f group by f.grupo
$$;

create function public.carga_tecnicos()
returns table(tecnico uuid,nombre text,reasignar boolean,cantidad bigint,mediana_horas double precision)
language plpgsql stable security invoker set search_path='' as $$
begin
  if not public.tiene_rol('admin') then
    raise exception 'Solo administración puede consultar la carga' using errcode='42501';
  end if;
  return query
  select r.tecnico,r.nombre,r.reasignar,count(*),
    percentile_cont(0.5) within group (order by r.horas_primera::double precision)
  from public.responsables_ordenes r where r.abierta
  group by r.tecnico,r.nombre,r.reasignar order by count(*) desc,r.nombre,r.tecnico;
end;
$$;

revoke all on function public.asignar_tecnico(uuid,uuid,bigint), public.filtrar_responsables(text),
  public.buscar_ordenes_tecnico(text,text,public.estado_orden,boolean), public.carga_tecnicos(),
  public.detalle_panel_tecnico(date,date,jsonb,text), public.resumen_panel_tecnico(date,date,jsonb,text) from public,anon;
grant execute on function public.asignar_tecnico(uuid,uuid,bigint), public.filtrar_responsables(text),
  public.buscar_ordenes_tecnico(text,text,public.estado_orden,boolean), public.carga_tecnicos(),
  public.detalle_panel_tecnico(date,date,jsonb,text), public.resumen_panel_tecnico(date,date,jsonb,text) to authenticated;
