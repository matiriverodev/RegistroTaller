-- El secreto sale una sola vez. Se conserva la huella y la auditoría de cada emisión.
create extension if not exists pgcrypto with schema extensions;
create table public.enlaces_qr (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes(id),
  huella text unique not null,
  emitido_por uuid not null references public.perfiles(id),
  emitido_en timestamptz not null default clock_timestamp(),
  revocado_por uuid references public.perfiles(id),
  revocado_en timestamptz,
  check ((revocado_por is null) = (revocado_en is null))
);
create unique index qr_unico on public.enlaces_qr(orden_id) where revocado_en is null;
alter table public.enlaces_qr enable row level security;
revoke all on public.enlaces_qr from public,anon,authenticated;
grant select(id,orden_id,revocado_en) on public.enlaces_qr to authenticated;
create policy qr_personal on public.enlaces_qr for select to authenticated
  using ((select public.tiene_rol('recepcion')));

create function public.gestionar_qr(p_orden uuid,p_emitir boolean,p_anterior uuid default null)
returns table(version uuid,secreto text)
language plpgsql security definer set search_path='' as $$
declare
  etapa public.estado_orden;
  actual uuid;
begin
  if not public.tiene_rol('recepcion') then
    raise exception 'Sin permiso para gestionar enlaces' using errcode='42501';
  end if;
  select estado into etapa from public.ordenes where id=p_orden for update;
  if not found or p_emitir is null or
     (p_emitir and etapa in ('entregada','devuelta_sin_reparar')) then
    raise exception 'La orden no admite la operación';
  end if;
  select id into actual from public.enlaces_qr where orden_id=p_orden and revocado_en is null;
  if actual is distinct from p_anterior or (actual is null and not p_emitir) then
    raise exception 'El enlace cambió. Actualizá el comprobante.';
  end if;
  update public.enlaces_qr set revocado_en=clock_timestamp(),revocado_por=auth.uid() where id=actual;
  if p_emitir then
    secreto := encode(extensions.gen_random_bytes(32),'hex');
    insert into public.enlaces_qr(orden_id,huella,emitido_por)
      values(p_orden,encode(sha256(convert_to(secreto,'UTF8')),'hex'),auth.uid())
      returning id into version;
    return next;
  end if;
end;
$$;
revoke all on function public.gestionar_qr(uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.gestionar_qr(uuid,boolean,uuid) to authenticated;

-- Contador compartido entre instancias. Sin token, orden ni dirección en claro.
create table public.limites_qr (
  origen text primary key,
  minuto timestamptz not null,
  cantidad int not null
);
create index limites_qr_minuto on public.limites_qr(minuto);
alter table public.limites_qr enable row level security;
revoke all on public.limites_qr from public,anon,authenticated;
grant select,insert,update,delete on public.limites_qr to service_role;
grant select on public.enlaces_qr to service_role;

create function public.consultar_qr(p_huella text,p_origen text)
returns table(numero bigint,estado text,fecha timestamptz)
language plpgsql security invoker set search_path='' as $$
declare
  ventana timestamptz := date_trunc('minute',clock_timestamp());
  intentos int;
begin
  insert into public.limites_qr as l values(p_origen,ventana,1)
  on conflict (origen) do update set minuto=ventana,
    cantidad=case when l.minuto=ventana then l.cantidad+1 else 1 end
  returning cantidad into intentos;
  if intentos>30 then
    -- Una excepción revertiría el contador.
    return query select null::bigint,'limite'::text,null::timestamptz;
    return;
  end if;
  if intentos=1 then
    delete from public.limites_qr l where l.minuto<ventana-interval '1 minute';
  end if;
  return query
    select o.numero,
      case when p.respuesta='rechazado' then 'revision' else o.estado::text end,
      greatest(h.fecha, p.respondido_en, cambio.creado_en)
    from public.enlaces_qr e
    join public.ordenes o on o.id=e.orden_id
    join lateral (select he.fecha from public.historial_estados he
      where he.orden_id=o.id order by he.fecha desc,he.id desc limit 1) h on true
    left join lateral (select pr.respuesta,pr.respondido_en from public.presupuestos pr
      where pr.orden_id=o.id order by pr.version desc limit 1) p on o.estado='esperando_aprobacion'
    -- Solo la primera versión tras un rechazo vuelve a pedir respuesta.
    left join lateral (select min(n.creado_en) as creado_en from public.presupuestos n
      where n.orden_id=o.id and n.version > (select max(r.version) from public.presupuestos r
        where r.orden_id=o.id and r.respuesta='rechazado')) cambio on p.respuesta='pendiente'
    where e.huella=p_huella and e.revocado_en is null
      and (o.estado not in ('entregada','devuelta_sin_reparar')
           or o.retirada_en + interval '720 hours' > clock_timestamp());
end;
$$;
revoke all on function public.consultar_qr(text,text) from public,anon,authenticated;
grant execute on function public.consultar_qr(text,text) to service_role;
