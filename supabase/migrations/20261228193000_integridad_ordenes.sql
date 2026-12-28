-- No modificar órdenes históricas. Verificar también las listas anteriores al cambio.
create function public.validar_pruebas_orden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(new.pruebas, '') !~ '[^[:space:]]' then
    if new.estado = 'entregada' then
      raise exception 'Para entregar la orden hay que cargar las pruebas realizadas';
    elsif new.estado = 'lista_para_retirar' then
      raise exception 'Una orden lista para retirar debe conservar las pruebas realizadas';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.validar_pruebas_orden() from public, anon, authenticated;
create trigger ordenes_validar_pruebas
  before insert or update of pruebas, estado on public.ordenes
  for each row execute function public.validar_pruebas_orden();

alter table public.presupuestos add column nota_respuesta text;

create or replace function public.crear_presupuesto(p_orden_id uuid, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado public.estado_orden;
  v_version integer;
  v_presupuesto_id uuid;
  item jsonb;
  posicion integer := 0;
  importe numeric := 0;
begin
  if not public.tiene_rol('tecnico') then
    raise exception 'Solo un técnico puede cargar presupuestos' using errcode = '42501';
  end if;

  select estado into v_estado from public.ordenes where id = p_orden_id for update;
  if not found then
    raise exception 'La orden no existe' using errcode = 'P0002';
  end if;

  if v_estado not in ('en_diagnostico', 'esperando_aprobacion') then
    raise exception 'Solo se puede presupuestar una orden en diagnóstico o esperando aprobación';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El presupuesto necesita al menos un ítem';
  end if;

  for item in select value from jsonb_array_elements(p_items) loop
    posicion := posicion + 1;
    if jsonb_typeof(item) <> 'object' or coalesce(item->>'tipo', '') not in ('repuesto', 'mano_de_obra') then
      raise exception 'Ítem %: elegí un tipo válido', posicion;
    end if;
    if jsonb_typeof(item->'descripcion') is distinct from 'string'
       or item->>'descripcion' !~ '[^[:space:]]' then
      raise exception 'Ítem %: escribí una descripción', posicion;
    end if;
    if jsonb_typeof(item->'cantidad') is distinct from 'number'
       or item->>'cantidad' !~ '^[1-9][0-9]*$' then
      raise exception 'Ítem %: ingresá una cantidad entera positiva', posicion;
    end if;
    if (item->>'cantidad')::numeric > 2147483647 then
      raise exception 'Ítem %: la cantidad es demasiado grande', posicion;
    end if;
    if jsonb_typeof(item->'precio_unitario') is distinct from 'number'
       or item->>'precio_unitario' !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' then
      raise exception 'Ítem %: ingresá un precio válido con hasta dos decimales', posicion;
    end if;
    importe := importe + (item->>'cantidad')::numeric * (item->>'precio_unitario')::numeric;
    if importe >= 1000000000000 then
      raise exception 'Ítem %: el total supera el importe permitido', posicion;
    end if;
  end loop;

  select coalesce(max(version), 0) + 1 into v_version
  from public.presupuestos
  where orden_id = p_orden_id;

  insert into public.presupuestos (orden_id, version, total)
  values (p_orden_id, v_version, importe)
  returning id into v_presupuesto_id;

  insert into public.presupuesto_items (presupuesto_id, tipo, descripcion, cantidad, precio_unitario)
  select v_presupuesto_id, i.tipo, i.descripcion, i.cantidad, i.precio_unitario
  from jsonb_to_recordset(p_items) as i (
    tipo public.tipo_item_presupuesto,
    descripcion text,
    cantidad integer,
    precio_unitario numeric(12, 2)
  );

  return v_presupuesto_id;
end;
$$;

-- Registra la respuesta del cliente al último presupuesto. Si lo aprueba, la orden pasa a reparación.
create or replace function public.responder_presupuesto(
  p_presupuesto_id uuid,
  p_respuesta public.respuesta_presupuesto,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_presupuesto public.presupuestos;
  v_estado public.estado_orden;
begin
  if not public.tiene_rol('recepcion') then
    raise exception 'Solo recepción puede registrar la respuesta del cliente' using errcode = '42501';
  end if;

  if p_respuesta = 'pendiente' then
    raise exception 'La respuesta tiene que ser "aprobado" o "rechazado"';
  end if;

  select * into v_presupuesto from public.presupuestos where id = p_presupuesto_id for update;
  if not found then
    raise exception 'El presupuesto no existe' using errcode = 'P0002';
  end if;

  select estado into v_estado from public.ordenes where id = v_presupuesto.orden_id for update;

  if v_estado <> 'esperando_aprobacion' then
    raise exception 'La orden no está esperando aprobación';
  end if;

  if v_presupuesto.respuesta <> 'pendiente' then
    raise exception 'El presupuesto ya tiene respuesta';
  end if;

  if exists (
    select 1 from public.presupuestos
    where orden_id = v_presupuesto.orden_id and version > v_presupuesto.version
  ) then
    raise exception 'Solo se puede responder la última versión del presupuesto';
  end if;

  update public.presupuestos
  set respuesta = p_respuesta,
      nota_respuesta = nullif(btrim(p_nota), ''),
      respondido_en = now(),
      respondido_por = auth.uid()
  where id = p_presupuesto_id;

  if p_respuesta = 'aprobado' then
    perform public.cambiar_estado_orden(v_presupuesto.orden_id, 'en_reparacion', p_nota);
  end if;
end;
$$;

-- La solicitud pertenece a quien registra el ingreso. Las órdenes anteriores
-- y las creadas con la versión previa de la aplicación no tienen solicitud.
alter table public.ordenes
  add column solicitud_id uuid,
  add column solicitud_huella text,
  add unique (creado_por, solicitud_id);

grant insert (solicitud_id, solicitud_huella) on public.ordenes to authenticated;

create function public.registrar_ingreso(
  p_solicitud_id uuid,
  p_falla text,
  p_cliente_id uuid default null,
  p_equipo_id uuid default null,
  p_nombre text default null,
  p_telefono text default null,
  p_email text default null,
  p_tipo text default null,
  p_marca text default null,
  p_modelo text default null,
  p_serie text default null,
  p_accesorios text default '',
  p_estado_fisico text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cliente uuid := p_cliente_id;
  equipo uuid := p_equipo_id;
  orden uuid;
  huella text;
  anterior text;
begin
  if not public.tiene_rol('recepcion') then
    raise exception 'Solo recepción puede registrar ingresos' using errcode = '42501';
  end if;
  if p_solicitud_id is null or coalesce(p_falla, '') !~ '[^[:space:]]' then
    raise exception 'Falta la solicitud o la falla reportada';
  end if;
  if cliente is null then
    if equipo is not null or coalesce(p_nombre, '') !~ '[^[:space:]]'
       or coalesce(p_telefono, '') !~ '[^[:space:]]' then
      raise exception 'El cliente nuevo requiere nombre, teléfono y equipo nuevo';
    end if;
    if p_email is not null and p_email !~ '^[^[:space:]@]+@[^[:space:]@]+$' then
      raise exception 'Revisá el correo del cliente';
    end if;
  elsif num_nonnulls(p_nombre, p_telefono, p_email) > 0 then
    raise exception 'Elegí un cliente existente o uno nuevo';
  end if;
  if equipo is null and coalesce(p_tipo, '') !~ '[^[:space:]]' then
    raise exception 'Indicá el tipo de equipo';
  elsif equipo is not null and num_nonnulls(p_tipo, p_marca, p_modelo, p_serie) > 0 then
    raise exception 'Elegí un equipo existente o uno nuevo';
  end if;

  -- Serializar reintentos concurrentes antes de crear cliente o equipo.
  perform pg_advisory_xact_lock(hashtextextended(p_solicitud_id::text, 0));
  huella := encode(sha256(convert_to(jsonb_build_array(
    cliente, equipo, p_nombre, p_telefono, p_email, p_tipo, p_marca, p_modelo,
    p_serie, p_falla, p_accesorios, p_estado_fisico
  )::text, 'UTF8')), 'hex');
  select id, solicitud_huella into orden, anterior from public.ordenes
  where creado_por = auth.uid() and solicitud_id = p_solicitud_id;
  if found then
    if anterior is distinct from huella then
      raise exception 'El ingreso ya se registró con otros datos. Revisá las órdenes antes de crear otra.';
    end if;
    return orden;
  end if;

  if cliente is null then
    insert into public.clientes (nombre, telefono, email)
    values (btrim(p_nombre), btrim(p_telefono), p_email) returning id into cliente;
  elsif not exists (select 1 from public.clientes where id = cliente) then
    raise exception 'El cliente seleccionado no existe';
  end if;

  if equipo is null then
    insert into public.equipos (cliente_id, tipo, marca, modelo, numero_serie)
    values (cliente, btrim(p_tipo), p_marca, p_modelo, p_serie) returning id into equipo;
  end if;

  -- Los triggers existentes comprueban la pertenencia y registran el historial.
  insert into public.ordenes (cliente_id, equipo_id, falla_reportada, accesorios,
                              estado_fisico, solicitud_id, solicitud_huella)
  values (cliente, equipo, btrim(p_falla), coalesce(p_accesorios, ''),
          coalesce(p_estado_fisico, ''), p_solicitud_id, huella)
  returning id into orden;
  return orden;
end;
$$;

revoke all on function public.registrar_ingreso(uuid,text,uuid,uuid,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.registrar_ingreso(uuid,text,uuid,uuid,text,text,text,text,text,text,text,text,text) to authenticated;
