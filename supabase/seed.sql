-- Datos de prueba para desarrollo local. Se cargan con `pnpm db:reset`.

-- Usuarios de prueba (contraseña de todos: registro123):
--   admin@registrotaller.local      Administrador
--   recepcion@registrotaller.local  Recepción
--   tecnico@registrotaller.local    Técnico
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  recovery_sent_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
select
  '00000000-0000-0000-0000-000000000000',
  u.id,
  'authenticated',
  'authenticated',
  u.email,
  crypt('registro123', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(),
  now(),
  '',
  '',
  '',
  ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'admin@registrotaller.local'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'recepcion@registrotaller.local'),
  ('55555555-5555-4555-8555-555555555555'::uuid, 'tecnico@registrotaller.local')
) as u (id, email);

insert into auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  u.identidad,
  u.id,
  u.id,
  jsonb_build_object('sub', u.id, 'email', u.email),
  'email',
  now(),
  now(),
  now()
from (values
  ('22222222-2222-4222-8222-222222222222'::uuid, '11111111-1111-4111-8111-111111111111'::uuid, 'admin@registrotaller.local'),
  ('44444444-4444-4444-8444-444444444444'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, 'recepcion@registrotaller.local'),
  ('66666666-6666-4666-8666-666666666666'::uuid, '55555555-5555-4555-8555-555555555555'::uuid, 'tecnico@registrotaller.local')
) as u (identidad, id, email);

insert into public.perfiles (id, nombre, rol) values
  ('11111111-1111-4111-8111-111111111111', 'Administrador', 'admin'),
  ('33333333-3333-4333-8333-333333333333', 'Lucía Recepción', 'recepcion'),
  ('55555555-5555-4555-8555-555555555555', 'Martín Técnico', 'tecnico');

-- Clientes, equipos y órdenes de ejemplo. Se cargan actuando como cada usuario para que
-- el historial de estados quede registrado con quién hizo cada paso.
do $$
declare
  recepcion constant text := '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';
  tecnico constant text := '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}';
  v_cliente uuid;
  v_equipo uuid;
  v_orden uuid;
  v_presupuesto uuid;
begin
  perform set_config('request.jwt.claims', recepcion, true);

  -- Orden recién ingresada.
  insert into public.clientes (nombre, telefono, email)
  values ('Ana Gómez', '11 5555-0101', 'ana.gomez@example.com')
  returning id into v_cliente;
  insert into public.equipos (cliente_id, tipo, marca, modelo, numero_serie)
  values (v_cliente, 'Notebook', 'Lenovo', 'IdeaPad 3', 'PF3ABC12')
  returning id into v_equipo;
  insert into public.ordenes (equipo_id, cliente_id, falla_reportada, accesorios, estado_fisico)
  values (v_equipo, v_cliente, 'No enciende', 'Cargador', 'Rayones en la tapa');

  -- Orden esperando la aprobación del presupuesto.
  insert into public.clientes (nombre, telefono)
  values ('Carlos Pérez', '11 5555-0202')
  returning id into v_cliente;
  insert into public.equipos (cliente_id, tipo, marca, modelo)
  values (v_cliente, 'Celular', 'Samsung', 'Galaxy A52')
  returning id into v_equipo;
  insert into public.ordenes (equipo_id, cliente_id, falla_reportada, accesorios, estado_fisico)
  values (v_equipo, v_cliente, 'Pantalla rota', 'Funda', 'Pantalla astillada')
  returning id into v_orden;

  perform set_config('request.jwt.claims', tecnico, true);
  perform public.cambiar_estado_orden(v_orden, 'en_diagnostico');
  update public.ordenes set diagnostico = 'Módulo de pantalla dañado' where id = v_orden;
  perform public.crear_presupuesto(v_orden, '[
    {"tipo": "repuesto", "descripcion": "Módulo de pantalla", "cantidad": 1, "precio_unitario": 85000},
    {"tipo": "mano_de_obra", "descripcion": "Cambio de módulo", "cantidad": 1, "precio_unitario": 25000}
  ]');
  perform public.cambiar_estado_orden(v_orden, 'esperando_aprobacion');

  -- Orden reparada y lista para retirar.
  perform set_config('request.jwt.claims', recepcion, true);
  insert into public.clientes (nombre, telefono, email)
  values ('Laura Fernández', '11 5555-0303', 'laura.fernandez@example.com')
  returning id into v_cliente;
  insert into public.equipos (cliente_id, tipo, marca, modelo, numero_serie)
  values (v_cliente, 'Impresora', 'HP', 'DeskJet 2775', 'CN12345678')
  returning id into v_equipo;
  insert into public.ordenes (equipo_id, cliente_id, falla_reportada, accesorios, estado_fisico)
  values (v_equipo, v_cliente, 'No toma las hojas', 'Cable USB', 'Buen estado')
  returning id into v_orden;

  perform set_config('request.jwt.claims', tecnico, true);
  perform public.cambiar_estado_orden(v_orden, 'en_diagnostico');
  update public.ordenes set diagnostico = 'Rodillo de arrastre gastado' where id = v_orden;
  v_presupuesto := public.crear_presupuesto(v_orden, '[
    {"tipo": "repuesto", "descripcion": "Rodillo de arrastre", "cantidad": 1, "precio_unitario": 12000},
    {"tipo": "mano_de_obra", "descripcion": "Cambio de rodillo y limpieza", "cantidad": 1, "precio_unitario": 15000}
  ]');
  perform public.cambiar_estado_orden(v_orden, 'esperando_aprobacion');

  perform set_config('request.jwt.claims', recepcion, true);
  perform public.responder_presupuesto(v_presupuesto, 'aprobado', 'Aprobó por WhatsApp');

  perform set_config('request.jwt.claims', tecnico, true);
  update public.ordenes set pruebas = 'Impresión de 20 hojas sin atascos' where id = v_orden;
  perform public.cambiar_estado_orden(v_orden, 'lista_para_retirar');

  perform set_config('request.jwt.claims', '', true);
end;
$$;
