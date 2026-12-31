-- Los cobros pertenecen al cliente de la orden, incluso después de la entrega.
create type public.medio_cobro as enum ('efectivo', 'transferencia', 'debito', 'credito', 'mercado_pago');
alter table public.ordenes add unique (id, cliente_id);

create table public.cobros (
  id uuid primary key,
  orden_id uuid not null,
  cliente_id uuid not null,
  foreign key (orden_id, cliente_id) references public.ordenes(id, cliente_id),
  fecha timestamptz not null default clock_timestamp(),
  responsable uuid not null references public.perfiles(id),
  medio public.medio_cobro not null,
  importe numeric(14,2) not null,
  concepto text not null,
  revierte uuid unique references public.cobros(id),
  motivo text,
  check (
    (concepto in ('sena','pago') and importe > 0 and revierte is null and motivo is null) or
    (concepto = 'reversion' and importe < 0 and revierte is not null and motivo is not null and btrim(motivo) <> '')
  )
);
create index cobros_orden_fecha on public.cobros(orden_id, fecha desc, id desc);
create index cobros_fecha on public.cobros(fecha);
alter table public.cobros enable row level security;
revoke all on public.cobros from public, anon, authenticated;
grant select on public.cobros to authenticated;
create policy cobros_lectura on public.cobros for select to authenticated
  using ((select public.tiene_rol('recepcion')));

-- La misma referencia permite recuperar una respuesta perdida sin otro asiento.
create function public.registrar_cobro(
  p_id uuid, p_orden uuid, p_concepto text,
  p_importe numeric default null, p_medio public.medio_cobro default null,
  p_revierte uuid default null, p_motivo text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cliente uuid;
  anterior public.cobros;
  original public.cobros;
  motivo_limpio text := nullif(btrim(p_motivo), '');
begin
  if not public.tiene_rol('recepcion') then
    raise exception 'Solo recepción y administración pueden registrar cobros' using errcode = '42501';
  end if;
  if p_id is null or p_concepto is null or p_concepto not in ('sena','pago','reversion') then
    raise exception 'Falta la referencia o el tipo de movimiento';
  end if;
  -- Serializa los reintentos y las reversiones simultáneas de una orden.
  select cliente_id into cliente from public.ordenes where id = p_orden for update;
  if not found then raise exception 'La orden no existe'; end if;

  if p_concepto = 'reversion' then
    if p_importe is not null or p_medio is not null or motivo_limpio is null or length(motivo_limpio) > 300 then
      raise exception 'Indicá el motivo de la reversión en hasta 300 caracteres';
    end if;
    select * into original from public.cobros
      where id = p_revierte and orden_id = p_orden and revierte is null;
    if not found then raise exception 'El cobro original no corresponde a la orden'; end if;
    p_importe := -original.importe;
    p_medio := original.medio;
  elsif p_importe is null or p_importe <= 0 or p_importe >= 1000000000000
    or p_importe <> round(p_importe,2) or p_medio is null
    or p_revierte is not null or motivo_limpio is not null then
    raise exception 'Revisá el medio y el importe positivo con hasta dos decimales';
  end if;

  select * into anterior from public.cobros where id = p_id;
  if found then
    if (anterior.orden_id, anterior.responsable, anterior.concepto, anterior.importe,
        anterior.medio, anterior.revierte, anterior.motivo)
      is distinct from (p_orden, auth.uid(), p_concepto, p_importe, p_medio, p_revierte, motivo_limpio) then
      raise exception 'La referencia ya se usó para otro movimiento';
    end if;
    return anterior.id;
  end if;

  if p_concepto = 'pago' and not exists (
    select 1 from public.presupuestos where orden_id = p_orden and respuesta = 'aprobado'
  ) then
    raise exception 'Sin presupuesto aprobado solo podés registrar una seña';
  end if;
  if p_revierte is not null and exists (select 1 from public.cobros where revierte = p_revierte) then
    raise exception 'El cobro ya fue revertido';
  end if;
  insert into public.cobros(id, orden_id, cliente_id, responsable, concepto, importe, medio, revierte, motivo)
    values (p_id, p_orden, cliente, auth.uid(), p_concepto, p_importe, p_medio, p_revierte, motivo_limpio);
  return p_id;
end;
$$;
revoke all on function public.registrar_cobro(uuid,uuid,text,numeric,public.medio_cobro,uuid,text) from public, anon;
grant execute on function public.registrar_cobro(uuid,uuid,text,numeric,public.medio_cobro,uuid,text) to authenticated;

-- Sin acuerdo no hay deuda calculable. Un saldo negativo es crédito del cliente.
create view public.saldos_ordenes with (security_invoker = true) as
select o.id as orden_id, o.numero, o.cliente_id, c.nombre as cliente, o.estado,
       p.id as presupuesto_id, p.version, p.total as acordado,
       m.neto as cobrado, p.total - m.neto as saldo
from public.ordenes o
join public.clientes c on c.id = o.cliente_id
left join lateral (
  select id, version, total from public.presupuestos
  where orden_id = o.id and respuesta = 'aprobado' order by version desc limit 1
) p on true
cross join lateral (
  select coalesce(sum(importe),0) as neto from public.cobros where orden_id = o.id
) m
where (select public.tiene_rol('recepcion'));

create view public.historial_cobros with (security_invoker = true) as
select m.*, p.nombre, r.id is not null as revertido
from public.cobros m
join public.perfiles p on p.id = m.responsable
left join public.cobros r on r.revierte = m.id;
revoke all on public.saldos_ordenes, public.historial_cobros from public, anon, authenticated;
grant select on public.saldos_ordenes, public.historial_cobros to authenticated;

-- Cada reversión impacta en su propia fecha. La fila sin medio es el total diario.
create function public.cierre_diario(p_dia date)
returns table(medio public.medio_cobro, entradas numeric, reversiones numeric, neto numeric)
language plpgsql stable security invoker set search_path = '' as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
begin
  if not public.tiene_rol('admin') then
    raise exception 'Solo administración puede consultar el cierre diario' using errcode = '42501';
  end if;
  return query
    select m.medio, coalesce(sum(m.importe) filter (where m.importe > 0),0),
      coalesce(sum(-m.importe) filter (where m.importe < 0),0), coalesce(sum(m.importe),0)
    from public.cobros m
    where m.fecha >= (p_dia::timestamp at time zone zona)
      and m.fecha < ((p_dia + 1)::timestamp at time zone zona)
    group by grouping sets ((m.medio), ()) order by m.medio nulls last;
end;
$$;
revoke all on function public.cierre_diario(date) from public, anon;
grant execute on function public.cierre_diario(date) to authenticated;
