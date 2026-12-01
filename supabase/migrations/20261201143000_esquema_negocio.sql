-- Esquema del negocio: clientes, equipos, órdenes, presupuestos, historial de estados y fotos.
-- Los permisos se aplican con RLS, privilegios por columna y funciones que validan las reglas del taller.

create type public.estado_orden as enum (
  'recibida',
  'en_diagnostico',
  'esperando_aprobacion',
  'en_reparacion',
  'esperando_repuesto',
  'lista_para_retirar',
  'entregada',
  'devuelta_sin_reparar'
);

create type public.respuesta_presupuesto as enum ('pendiente', 'aprobado', 'rechazado');

create type public.tipo_item_presupuesto as enum ('repuesto', 'mano_de_obra');

-- ---------------------------------------------------------------------------
-- Funciones de permisos
-- ---------------------------------------------------------------------------

-- true si el usuario autenticado tiene un perfil activo (cualquier rol).
create function public.es_personal()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfiles
    where id = auth.uid()
      and activo
  );
$$;

-- true si el usuario autenticado tiene perfil activo con alguno de los roles indicados.
-- El administrador siempre cumple.
create function public.tiene_rol(variadic roles public.rol_usuario[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfiles
    where id = auth.uid()
      and activo
      and (rol = 'admin' or rol = any (roles))
  );
$$;

revoke all on function public.es_personal() from public, anon;
revoke all on function public.tiene_rol(public.rol_usuario[]) from public, anon;
grant execute on function public.es_personal() to authenticated;
grant execute on function public.tiene_rol(public.rol_usuario[]) to authenticated;

-- El personal activo puede ver los nombres y roles del resto (por ejemplo, en la línea de tiempo).
create policy "perfiles_select_personal" on public.perfiles
  for select to authenticated
  using ((select public.es_personal()));

create function public.actualizar_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Clientes y equipos
-- ---------------------------------------------------------------------------

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  telefono text not null check (btrim(telefono) <> ''),
  email text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.clientes is 'Clientes del taller. No se registran DNI, contraseñas ni patrones de desbloqueo';

create sequence public.equipos_codigo_interno_seq;

-- Código interno legible para identificar el equipo: EQ-000001, EQ-000002, ...
create function public.generar_codigo_interno()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select 'EQ-' || lpad(n::text, greatest(6, length(n::text)), '0')
  from (select nextval('public.equipos_codigo_interno_seq') as n) as s;
$$;

-- Se usa como valor por defecto, por eso quien inserta equipos necesita poder ejecutarla.
revoke all on function public.generar_codigo_interno() from public, anon;
grant execute on function public.generar_codigo_interno() to authenticated;

create table public.equipos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  tipo text not null check (btrim(tipo) <> ''),
  marca text,
  modelo text,
  numero_serie text,
  codigo_interno text not null unique default public.generar_codigo_interno(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.equipos is 'Equipos de los clientes. El código interno lo genera la base para todos los equipos';

create index equipos_cliente_id_idx on public.equipos (cliente_id);

-- ---------------------------------------------------------------------------
-- Órdenes
-- ---------------------------------------------------------------------------

create table public.ordenes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  equipo_id uuid not null references public.equipos (id) on delete restrict,
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  falla_reportada text not null check (btrim(falla_reportada) <> ''),
  accesorios text not null default '',
  estado_fisico text not null default '',
  estado public.estado_orden not null default 'recibida',
  diagnostico text,
  pruebas text,
  creado_por uuid references public.perfiles (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  retirada_en timestamptz
);

comment on table public.ordenes is 'Órdenes de reparación. El número es correlativo y el estado solo cambia con cambiar_estado_orden()';
comment on column public.ordenes.retirada_en is 'Fecha de entrega o devolución sin reparar';

create index ordenes_equipo_id_idx on public.ordenes (equipo_id);
create index ordenes_cliente_id_idx on public.ordenes (cliente_id);
create index ordenes_estado_idx on public.ordenes (estado);

-- Transiciones de estado permitidas y el rol que puede hacer cada una (el administrador puede todas).
create table public.transiciones_estado (
  desde public.estado_orden not null,
  hacia public.estado_orden not null,
  rol public.rol_usuario not null,
  primary key (desde, hacia)
);

comment on table public.transiciones_estado is 'Transiciones de estado permitidas y el rol responsable de cada una';

insert into public.transiciones_estado (desde, hacia, rol) values
  ('recibida', 'en_diagnostico', 'tecnico'),
  ('en_diagnostico', 'esperando_aprobacion', 'tecnico'),
  ('esperando_aprobacion', 'en_reparacion', 'recepcion'),
  ('en_reparacion', 'esperando_repuesto', 'tecnico'),
  ('esperando_repuesto', 'en_reparacion', 'tecnico'),
  ('en_reparacion', 'lista_para_retirar', 'tecnico'),
  ('lista_para_retirar', 'entregada', 'recepcion'),
  ('esperando_aprobacion', 'devuelta_sin_reparar', 'recepcion'),
  ('en_diagnostico', 'devuelta_sin_reparar', 'recepcion'),
  ('en_reparacion', 'devuelta_sin_reparar', 'recepcion'),
  ('esperando_repuesto', 'devuelta_sin_reparar', 'recepcion');

-- Valida qué campos puede editar cada rol y bloquea la edición de órdenes cerradas.
create function public.validar_edicion_orden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Sin usuario autenticado (migraciones, seed, service role) no se aplican reglas de rol.
  if auth.uid() is null then
    return new;
  end if;

  if (new.falla_reportada, new.accesorios, new.estado_fisico, new.equipo_id, new.cliente_id,
      new.diagnostico, new.pruebas)
     is distinct from
     (old.falla_reportada, old.accesorios, old.estado_fisico, old.equipo_id, old.cliente_id,
      old.diagnostico, old.pruebas)
     and old.estado in ('entregada', 'devuelta_sin_reparar') then
    raise exception 'La orden está cerrada y no se puede modificar';
  end if;

  if (new.falla_reportada, new.accesorios, new.estado_fisico, new.equipo_id, new.cliente_id)
     is distinct from
     (old.falla_reportada, old.accesorios, old.estado_fisico, old.equipo_id, old.cliente_id)
     and not public.tiene_rol('recepcion') then
    raise exception 'Solo recepción puede modificar los datos de ingreso'
      using errcode = '42501';
  end if;

  if (new.diagnostico, new.pruebas) is distinct from (old.diagnostico, old.pruebas)
     and not public.tiene_rol('tecnico') then
    raise exception 'Solo un técnico puede cargar el diagnóstico y las pruebas'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- El equipo de la orden tiene que pertenecer al cliente de la orden. Solo se valida al cargar
-- o corregir esos datos, así un cambio de dueño posterior del equipo no afecta órdenes viejas.
-- FOR SHARE espera a que termine un cambio de dueño concurrente del equipo.
create function public.validar_cliente_equipo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Quien no es recepción ni admin es rechazado después por RLS o por validar_edicion_orden;
  -- no se valida acá para no revelar a quién pertenece un equipo.
  if auth.uid() is not null and not public.tiene_rol('recepcion') then
    return new;
  end if;

  perform 1 from public.equipos
  where id = new.equipo_id and cliente_id = new.cliente_id
  for share;
  if not found then
    raise exception 'El equipo no pertenece al cliente de la orden';
  end if;
  return new;
end;
$$;

create trigger ordenes_validar_cliente_equipo
  before insert or update of equipo_id, cliente_id on public.ordenes
  for each row execute function public.validar_cliente_equipo();

create trigger ordenes_validar_edicion
  before update on public.ordenes
  for each row execute function public.validar_edicion_orden();

create trigger ordenes_actualizar_timestamp
  before update on public.ordenes
  for each row execute function public.actualizar_timestamp();

create trigger clientes_actualizar_timestamp
  before update on public.clientes
  for each row execute function public.actualizar_timestamp();

create trigger equipos_actualizar_timestamp
  before update on public.equipos
  for each row execute function public.actualizar_timestamp();

-- ---------------------------------------------------------------------------
-- Historial de estados
-- ---------------------------------------------------------------------------

create table public.historial_estados (
  id bigint generated always as identity primary key,
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  estado_anterior public.estado_orden,
  estado_nuevo public.estado_orden not null,
  usuario_id uuid references public.perfiles (id),
  fecha timestamptz not null default now(),
  nota text
);

comment on table public.historial_estados is 'Cambios de estado de cada orden. Se carga solo con un trigger';

create index historial_estados_orden_id_idx on public.historial_estados (orden_id, fecha);

-- Registra la creación y cada cambio de estado. La nota llega por la configuración
-- local "registrotaller.nota_estado" (la define cambiar_estado_orden).
create function public.registrar_historial_estado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.historial_estados (orden_id, estado_anterior, estado_nuevo, usuario_id, nota)
  values (
    new.id,
    case when tg_op = 'UPDATE' then old.estado end,
    new.estado,
    auth.uid(),
    nullif(btrim(current_setting('registrotaller.nota_estado', true)), '')
  );
  return null;
end;
$$;

create trigger ordenes_historial_insert
  after insert on public.ordenes
  for each row execute function public.registrar_historial_estado();

create trigger ordenes_historial_update
  after update of estado on public.ordenes
  for each row
  when (old.estado is distinct from new.estado)
  execute function public.registrar_historial_estado();

-- ---------------------------------------------------------------------------
-- Presupuestos
-- ---------------------------------------------------------------------------

create table public.presupuestos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  version integer not null check (version > 0),
  total numeric(14, 2) not null default 0 check (total >= 0),
  respuesta public.respuesta_presupuesto not null default 'pendiente',
  respondido_en timestamptz,
  respondido_por uuid references public.perfiles (id),
  creado_por uuid references public.perfiles (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  unique (orden_id, version)
);

comment on table public.presupuestos is 'Presupuestos versionados en ARS. Se crean con crear_presupuesto() y se responden con responder_presupuesto()';

create table public.presupuesto_items (
  id uuid primary key default gen_random_uuid(),
  presupuesto_id uuid not null references public.presupuestos (id) on delete cascade,
  tipo public.tipo_item_presupuesto not null,
  descripcion text not null check (btrim(descripcion) <> ''),
  cantidad integer not null check (cantidad > 0),
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  subtotal numeric(14, 2) generated always as (cantidad * precio_unitario) stored
);

comment on table public.presupuesto_items is 'Ítems de repuestos y mano de obra de cada versión de presupuesto';

create index presupuesto_items_presupuesto_id_idx on public.presupuesto_items (presupuesto_id);

-- ---------------------------------------------------------------------------
-- Fotos de ingreso (el bucket de Storage se crea en la tarea 7)
-- ---------------------------------------------------------------------------

create table public.orden_fotos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  ruta text not null unique,
  creado_por uuid references public.perfiles (id) default auth.uid(),
  creado_en timestamptz not null default now()
);

comment on table public.orden_fotos is 'Referencias a las fotos de ingreso guardadas en un bucket privado de Storage';

create index orden_fotos_orden_id_idx on public.orden_fotos (orden_id);

-- ---------------------------------------------------------------------------
-- Funciones de negocio
-- ---------------------------------------------------------------------------

-- Cambia el estado de una orden validando la transición, el rol y los requisitos.
create function public.cambiar_estado_orden(
  p_orden_id uuid,
  p_estado public.estado_orden,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orden public.ordenes;
  v_rol public.rol_usuario;
  v_respuesta public.respuesta_presupuesto;
begin
  if not public.es_personal() then
    raise exception 'Usuario sin perfil activo' using errcode = '42501';
  end if;

  select * into v_orden from public.ordenes where id = p_orden_id for update;
  if not found then
    raise exception 'La orden no existe' using errcode = 'P0002';
  end if;

  select rol into v_rol
  from public.transiciones_estado
  where desde = v_orden.estado and hacia = p_estado;
  if not found then
    raise exception 'No se puede pasar de "%" a "%"', v_orden.estado, p_estado;
  end if;

  if not public.tiene_rol(v_rol) then
    raise exception 'Tu rol no puede pasar la orden de "%" a "%"', v_orden.estado, p_estado
      using errcode = '42501';
  end if;

  select respuesta into v_respuesta
  from public.presupuestos
  where orden_id = p_orden_id
  order by version desc
  limit 1;

  if p_estado = 'esperando_aprobacion' and v_respuesta is distinct from 'pendiente' then
    raise exception 'Para pedir aprobación hace falta un presupuesto pendiente de respuesta';
  end if;

  if v_orden.estado = 'esperando_aprobacion' and p_estado = 'en_reparacion'
     and v_respuesta is distinct from 'aprobado' then
    raise exception 'Para pasar a reparación el cliente tiene que aprobar el último presupuesto';
  end if;

  if p_estado = 'lista_para_retirar' and coalesce(btrim(v_orden.pruebas), '') = '' then
    raise exception 'Para pasar a "Lista para retirar" hay que cargar las pruebas realizadas';
  end if;

  perform set_config('registrotaller.nota_estado', coalesce(p_nota, ''), true);

  update public.ordenes
  set estado = p_estado,
      retirada_en = case
        when p_estado in ('entregada', 'devuelta_sin_reparar') then now()
        else retirada_en
      end
  where id = p_orden_id;

  perform set_config('registrotaller.nota_estado', '', true);
end;
$$;

-- Crea una nueva versión del presupuesto de una orden con sus ítems y devuelve su id.
-- p_items: [{"tipo": "repuesto", "descripcion": "...", "cantidad": 1, "precio_unitario": 1000}, ...]
create function public.crear_presupuesto(p_orden_id uuid, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado public.estado_orden;
  v_version integer;
  v_presupuesto_id uuid;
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

  select coalesce(max(version), 0) + 1 into v_version
  from public.presupuestos
  where orden_id = p_orden_id;

  insert into public.presupuestos (orden_id, version)
  values (p_orden_id, v_version)
  returning id into v_presupuesto_id;

  insert into public.presupuesto_items (presupuesto_id, tipo, descripcion, cantidad, precio_unitario)
  select v_presupuesto_id, i.tipo, i.descripcion, i.cantidad, i.precio_unitario
  from jsonb_to_recordset(p_items) as i (
    tipo public.tipo_item_presupuesto,
    descripcion text,
    cantidad integer,
    precio_unitario numeric(12, 2)
  );

  update public.presupuestos
  set total = (
    select coalesce(sum(subtotal), 0)
    from public.presupuesto_items
    where presupuesto_id = v_presupuesto_id
  )
  where id = v_presupuesto_id;

  return v_presupuesto_id;
end;
$$;

-- Registra la respuesta del cliente al último presupuesto. Si lo aprueba, la orden pasa a reparación.
create function public.responder_presupuesto(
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
      respondido_en = now(),
      respondido_por = auth.uid()
  where id = p_presupuesto_id;

  if p_respuesta = 'aprobado' then
    perform public.cambiar_estado_orden(v_presupuesto.orden_id, 'en_reparacion', p_nota);
  end if;
end;
$$;

revoke all on function public.cambiar_estado_orden(uuid, public.estado_orden, text) from public, anon;
revoke all on function public.crear_presupuesto(uuid, jsonb) from public, anon;
revoke all on function public.responder_presupuesto(uuid, public.respuesta_presupuesto, text) from public, anon;
grant execute on function public.cambiar_estado_orden(uuid, public.estado_orden, text) to authenticated;
grant execute on function public.crear_presupuesto(uuid, jsonb) to authenticated;
grant execute on function public.responder_presupuesto(uuid, public.respuesta_presupuesto, text) to authenticated;

-- Las funciones de trigger no se llaman directamente.
revoke all on function public.validar_edicion_orden() from public, anon, authenticated;
revoke all on function public.validar_cliente_equipo() from public, anon, authenticated;
revoke all on function public.registrar_historial_estado() from public, anon, authenticated;
revoke all on function public.actualizar_timestamp() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Privilegios por tabla y columna
-- ---------------------------------------------------------------------------

revoke all on
  public.clientes,
  public.equipos,
  public.ordenes,
  public.transiciones_estado,
  public.historial_estados,
  public.presupuestos,
  public.presupuesto_items,
  public.orden_fotos
from anon, authenticated;

grant select on
  public.clientes,
  public.equipos,
  public.ordenes,
  public.transiciones_estado,
  public.historial_estados,
  public.presupuestos,
  public.presupuesto_items,
  public.orden_fotos
to authenticated;

grant insert (nombre, telefono, email), update (nombre, telefono, email), delete
  on public.clientes to authenticated;

grant insert (cliente_id, tipo, marca, modelo, numero_serie),
  update (cliente_id, tipo, marca, modelo, numero_serie),
  delete
  on public.equipos to authenticated;

grant insert (equipo_id, cliente_id, falla_reportada, accesorios, estado_fisico),
  update (equipo_id, cliente_id, falla_reportada, accesorios, estado_fisico, diagnostico, pruebas)
  on public.ordenes to authenticated;

grant insert (orden_id, ruta), delete on public.orden_fotos to authenticated;

-- ---------------------------------------------------------------------------
-- Políticas RLS
-- ---------------------------------------------------------------------------

alter table public.clientes enable row level security;
alter table public.equipos enable row level security;
alter table public.ordenes enable row level security;
alter table public.transiciones_estado enable row level security;
alter table public.historial_estados enable row level security;
alter table public.presupuestos enable row level security;
alter table public.presupuesto_items enable row level security;
alter table public.orden_fotos enable row level security;

-- Lectura: todo el personal activo.
create policy "clientes_select" on public.clientes
  for select to authenticated using ((select public.es_personal()));
create policy "equipos_select" on public.equipos
  for select to authenticated using ((select public.es_personal()));
create policy "ordenes_select" on public.ordenes
  for select to authenticated using ((select public.es_personal()));
create policy "transiciones_estado_select" on public.transiciones_estado
  for select to authenticated using ((select public.es_personal()));
create policy "historial_estados_select" on public.historial_estados
  for select to authenticated using ((select public.es_personal()));
create policy "presupuestos_select" on public.presupuestos
  for select to authenticated using ((select public.es_personal()));
create policy "presupuesto_items_select" on public.presupuesto_items
  for select to authenticated using ((select public.es_personal()));
create policy "orden_fotos_select" on public.orden_fotos
  for select to authenticated using ((select public.es_personal()));

-- Clientes y equipos: recepción los crea y edita; el administrador borra los que no tienen órdenes
-- (las claves foráneas de las órdenes impiden borrar el resto).
create policy "clientes_insert" on public.clientes
  for insert to authenticated with check ((select public.tiene_rol('recepcion')));
create policy "clientes_update" on public.clientes
  for update to authenticated
  using ((select public.tiene_rol('recepcion')))
  with check ((select public.tiene_rol('recepcion')));
create policy "clientes_delete" on public.clientes
  for delete to authenticated using ((select public.es_admin()));

create policy "equipos_insert" on public.equipos
  for insert to authenticated with check ((select public.tiene_rol('recepcion')));
create policy "equipos_update" on public.equipos
  for update to authenticated
  using ((select public.tiene_rol('recepcion')))
  with check ((select public.tiene_rol('recepcion')));
create policy "equipos_delete" on public.equipos
  for delete to authenticated using ((select public.es_admin()));

-- Órdenes: recepción las crea. Todo el personal puede editar; el trigger
-- validar_edicion_orden limita qué campos toca cada rol. No se borran.
create policy "ordenes_insert" on public.ordenes
  for insert to authenticated with check ((select public.tiene_rol('recepcion')));
create policy "ordenes_update" on public.ordenes
  for update to authenticated
  using ((select public.es_personal()))
  with check ((select public.es_personal()));

-- Fotos: recepción las sube y las quita mientras la orden siga abierta.
create policy "orden_fotos_insert" on public.orden_fotos
  for insert to authenticated
  with check (
    (select public.tiene_rol('recepcion'))
    and exists (
      select 1 from public.ordenes o
      where o.id = orden_id and o.estado not in ('entregada', 'devuelta_sin_reparar')
    )
  );
create policy "orden_fotos_delete" on public.orden_fotos
  for delete to authenticated
  using (
    (select public.tiene_rol('recepcion'))
    and exists (
      select 1 from public.ordenes o
      where o.id = orden_id and o.estado not in ('entregada', 'devuelta_sin_reparar')
    )
  );
