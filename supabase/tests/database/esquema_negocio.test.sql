-- Tests del esquema del negocio: permisos por rol (RLS) y reglas de estados.
-- Se corren con `pnpm db:test`. Todo se revierte al final.

begin;

create extension if not exists pgtap with schema extensions;

select plan(65);

-- Usuarios de prueba.
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@test.local'),
  ('a0000000-0000-4000-8000-000000000002', 'recepcion@test.local'),
  ('a0000000-0000-4000-8000-000000000003', 'tecnico@test.local'),
  ('a0000000-0000-4000-8000-000000000004', 'inactivo@test.local');

insert into public.perfiles (id, nombre, rol, activo) values
  ('a0000000-0000-4000-8000-000000000001', 'Admin Test', 'admin', true),
  ('a0000000-0000-4000-8000-000000000002', 'Recepción Test', 'recepcion', true),
  ('a0000000-0000-4000-8000-000000000003', 'Técnico Test', 'tecnico', true),
  ('a0000000-0000-4000-8000-000000000004', 'Inactivo Test', 'recepcion', false);

-- ---------------------------------------------------------------------------
-- Sin sesión o con perfil inactivo
-- ---------------------------------------------------------------------------

set local role anon;

select throws_ok(
  'select * from public.ordenes',
  '42501', null,
  'anon no puede leer órdenes'
);

select throws_ok(
  $$select public.cambiar_estado_orden(gen_random_uuid(), 'en_diagnostico')$$,
  '42501', null,
  'anon no puede cambiar estados'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000004"}', true);

select is((select count(*)::int from public.ordenes), 0, 'un perfil inactivo no ve órdenes');

select throws_ok(
  $$insert into public.clientes (nombre, telefono) values ('X', '1')$$,
  '42501', null,
  'un perfil inactivo no puede crear clientes'
);

-- ---------------------------------------------------------------------------
-- Ingreso
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003"}', true);

select throws_ok(
  $$insert into public.clientes (nombre, telefono) values ('Cliente Técnico', '999')$$,
  '42501', null,
  'un técnico no puede crear clientes'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002"}', true);

select lives_ok(
  $$insert into public.clientes (nombre, telefono) values ('Cliente Test', '000-test')$$,
  'recepción crea un cliente'
);

select lives_ok(
  $$insert into public.equipos (cliente_id, tipo, marca)
    select id, 'Notebook', 'Test' from public.clientes where telefono = '000-test'$$,
  'recepción crea un equipo'
);

select matches(
  (select codigo_interno from public.equipos where marca = 'Test'),
  '^EQ-[0-9]{6,}$',
  'la base genera el código interno del equipo'
);

select throws_ok(
  $$update public.equipos set codigo_interno = 'EQ-X' where marca = 'Test'$$,
  '42501', null,
  'el código interno no se puede editar'
);

select lives_ok(
  $$insert into public.ordenes (equipo_id, cliente_id, falla_reportada)
    select e.id, e.cliente_id, f.falla
    from public.equipos e, (values ('Falla A'), ('Falla B'), ('Falla C')) as f (falla)
    where e.marca = 'Test'$$,
  'recepción crea órdenes'
);

insert into public.clientes (nombre, telefono)
values ('Otro Cliente Test', '001-test');

select throws_ok(
  $$insert into public.ordenes (equipo_id, cliente_id, falla_reportada)
    select id, (select id from public.clientes where telefono = '001-test'), 'Falla cruzada'
    from public.equipos where marca = 'Test'$$,
  'P0001', 'El equipo no pertenece al cliente de la orden',
  'el equipo tiene que ser del cliente de la orden'
);

select is(
  (select array_agg(estado::text) from public.ordenes where falla_reportada like 'Falla _'),
  array['recibida', 'recibida', 'recibida'],
  'las órdenes nuevas quedan en "recibida"'
);

select is(
  (select max(numero) - min(numero) from public.ordenes where falla_reportada like 'Falla _'),
  2::bigint,
  'el número de orden es correlativo'
);

select is(
  (select count(*)::int from public.historial_estados h
   join public.ordenes o on o.id = h.orden_id
   where o.falla_reportada = 'Falla A' and h.estado_anterior is null and h.estado_nuevo = 'recibida'
     and h.usuario_id = 'a0000000-0000-4000-8000-000000000002'),
  1,
  'la creación queda en el historial con el usuario'
);

-- ---------------------------------------------------------------------------
-- Cambios de estado y edición por rol
-- ---------------------------------------------------------------------------

select throws_ok(
  $$update public.ordenes set estado = 'entregada' where falla_reportada = 'Falla A'$$,
  '42501', null,
  'el estado no se puede cambiar con un UPDATE directo'
);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'en_diagnostico')$$,
  '42501', null,
  'recepción no puede pasar a diagnóstico'
);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'entregada')$$,
  'P0001', null,
  'no se puede saltear estados'
);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'devuelta_sin_reparar')$$,
  'P0001', null,
  'una orden recibida no se puede devolver sin reparar'
);

select throws_ok(
  $$update public.ordenes set diagnostico = 'X' where falla_reportada = 'Falla A'$$,
  '42501', null,
  'recepción no puede cargar el diagnóstico'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003"}', true);

select lives_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'en_diagnostico', 'Empiezo')$$,
  'el técnico pasa la orden a diagnóstico'
);

select is(
  (select h.nota from public.historial_estados h
   join public.ordenes o on o.id = h.orden_id
   where o.falla_reportada = 'Falla A' and h.estado_nuevo = 'en_diagnostico'),
  'Empiezo',
  'el historial guarda la nota del cambio'
);

select throws_ok(
  $$update public.ordenes set falla_reportada = 'Otra' where falla_reportada = 'Falla A'$$,
  '42501', null,
  'el técnico no puede modificar los datos de ingreso'
);

select lives_ok(
  $$update public.ordenes set diagnostico = 'Placa dañada' where falla_reportada = 'Falla A'$$,
  'el técnico carga el diagnóstico'
);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'esperando_aprobacion')$$,
  'P0001', null,
  'no se pide aprobación sin presupuesto'
);

-- ---------------------------------------------------------------------------
-- Presupuestos
-- ---------------------------------------------------------------------------

select throws_ok(
  $$insert into public.presupuestos (orden_id, version)
    select id, 1 from public.ordenes where falla_reportada = 'Falla A'$$,
  '42501', null,
  'los presupuestos no se insertan directamente'
);

-- La validación debe ocurrir antes de asignar una versión.
select throws_ok(
  format('select public.crear_presupuesto(%L, %L)', o.id, caso.items),
  'P0001', null, caso.nombre
)
from public.ordenes o cross join (values
  ('null', 'rechaza una lista nula'),
  ('{}', 'rechaza un objeto en vez de una lista'),
  ('[null]', 'rechaza un ítem nulo'),
  ('[{"tipo":"repuesto","descripcion":"X","cantidad":1}]', 'exige precio'),
  ('[{"tipo":"repuesto","descripcion":"X","cantidad":1,"precio_unitario":""}]', 'rechaza precio vacío'),
  ('[{"tipo":"repuesto","descripcion":"X","cantidad":0,"precio_unitario":1}]', 'rechaza cantidad cero'),
  ('[{"tipo":"repuesto","descripcion":"X","cantidad":1.5,"precio_unitario":1}]', 'rechaza cantidad fraccionaria'),
  ('[{"tipo":"repuesto","descripcion":" ","cantidad":1,"precio_unitario":1}]', 'rechaza descripción en blanco'),
  ('[{"tipo":"repuesto","descripcion":"X","cantidad":1,"precio_unitario":1.005}]', 'no redondea el precio en silencio')
) caso(items, nombre)
where o.falla_reportada = 'Falla A';

select is((select count(*) from public.presupuestos p join public.ordenes o on o.id = p.orden_id
           where o.falla_reportada = 'Falla A'), 0::bigint, 'ningún ítem inválido crea una versión');

select lives_ok(
  $$select public.crear_presupuesto(
      (select id from public.ordenes where falla_reportada = 'Falla A'),
      '[{"tipo": "repuesto", "descripcion": "Placa", "cantidad": 2, "precio_unitario": 1000.50},
        {"tipo": "mano_de_obra", "descripcion": "Cambio", "cantidad": 1, "precio_unitario": 500}]'
    )$$,
  'el técnico crea un presupuesto'
);

select is(
  (select p.total from public.presupuestos p
   join public.ordenes o on o.id = p.orden_id
   where o.falla_reportada = 'Falla A' and p.version = 1),
  2501.00::numeric,
  'el total suma los ítems'
);

select lives_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'esperando_aprobacion')$$,
  'con presupuesto se pide aprobación'
);

select throws_ok(
  $$select public.responder_presupuesto(
      (select p.id from public.presupuestos p join public.ordenes o on o.id = p.orden_id
       where o.falla_reportada = 'Falla A' and p.version = 1),
      'aprobado')$$,
  '42501', null,
  'el técnico no registra la respuesta del cliente'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002"}', true);
select public.responder_presupuesto(p.id, 'rechazado', 'Supera el presupuesto')
from public.presupuestos p join public.ordenes o on o.id = p.orden_id
where o.falla_reportada = 'Falla A';

select is((select estado::text from public.ordenes where falla_reportada = 'Falla A'),
          'esperando_aprobacion', 'el rechazo permite volver a presupuestar');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003"}', true);

select lives_ok(
  $$select public.crear_presupuesto(
      (select id from public.ordenes where falla_reportada = 'Falla A'),
      '[{"tipo": "repuesto", "descripcion": "Placa", "cantidad": 1, "precio_unitario": 0}]'
    )$$,
  'un cambio de presupuesto crea una versión nueva'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002"}', true);

select throws_ok(
  $$select public.crear_presupuesto(
      (select id from public.ordenes where falla_reportada = 'Falla A'),
      '[{"tipo": "repuesto", "descripcion": "X", "cantidad": 1, "precio_unitario": 1}]'
    )$$,
  '42501', null,
  'recepción no crea presupuestos'
);

select throws_ok(
  $$select public.responder_presupuesto(
      (select p.id from public.presupuestos p join public.ordenes o on o.id = p.orden_id
       where o.falla_reportada = 'Falla A' and p.version = 1),
      'aprobado')$$,
  'P0001', 'El presupuesto ya tiene respuesta',
  'no se puede cambiar una respuesta anterior'
);

select lives_ok(
  $$select public.responder_presupuesto(
      (select p.id from public.presupuestos p join public.ordenes o on o.id = p.orden_id
       where o.falla_reportada = 'Falla A' and p.version = 2),
      'aprobado', 'Aprobó por teléfono')$$,
  'recepción registra la aprobación'
);

select is(
  (select estado::text from public.ordenes where falla_reportada = 'Falla A'),
  'en_reparacion',
  'al aprobar, la orden pasa a reparación'
);

select is(
  (select array_agg(p.nota_respuesta order by version) from public.presupuestos p
   join public.ordenes o on o.id = p.orden_id where o.falla_reportada = 'Falla A'
   and p.respondido_por = auth.uid() and p.respondido_en is not null),
  array['Supera el presupuesto', 'Aprobó por teléfono'], 'cada versión conserva nota, responsable y fecha'
);
select is((select total from public.presupuestos p join public.ordenes o on o.id = p.orden_id
           where o.falla_reportada = 'Falla A' and version = 2), 0::numeric, 'admite precio cero explícito');
select is((select count(*) from public.historial_estados h join public.ordenes o on o.id = h.orden_id
           where o.falla_reportada = 'Falla A' and h.estado_nuevo = 'en_reparacion'),
          1::bigint, 'una sola transición a reparación');

-- ---------------------------------------------------------------------------
-- Pruebas, entrega y orden cerrada
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003"}', true);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'lista_para_retirar')$$,
  'P0001', null,
  'sin pruebas no pasa a "Lista para retirar"'
);

select lives_ok(
  $$update public.ordenes set pruebas = 'Enciende y carga' where falla_reportada = 'Falla A';
    select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'lista_para_retirar')$$,
  'con pruebas pasa a "Lista para retirar"'
);

select throws_ok(
  $$update public.ordenes set pruebas = null where falla_reportada = 'Falla A'$$,
  'P0001', null, 'no se pueden borrar las pruebas de una orden lista'
);
select throws_ok(
  $$update public.ordenes set pruebas = E' \n\t' where falla_reportada = 'Falla A'$$,
  'P0001', null, 'no se pueden dejar pruebas en blanco'
);

-- Simular una orden previa a la migración, sin alterar datos fuera de la transacción.
reset role;
alter table public.ordenes disable trigger ordenes_validar_pruebas;
update public.ordenes set pruebas = null where falla_reportada = 'Falla A';
alter table public.ordenes enable trigger ordenes_validar_pruebas;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002"}', true);

select throws_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'entregada')$$,
  'P0001', 'Para entregar la orden hay que cargar las pruebas realizadas', 'rechaza entrega sin pruebas'
);
select ok((select estado = 'lista_para_retirar' and retirada_en is null and not exists (
             select 1 from public.historial_estados where orden_id = o.id and estado_nuevo = 'entregada')
           from public.ordenes o where falla_reportada = 'Falla A'), 'el rechazo no registra retiro ni historial');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003"}', true);
select lives_ok(
  $$update public.ordenes set pruebas = 'Prueba de carga corregida' where falla_reportada = 'Falla A'$$,
  'el técnico corrige pruebas antes de la entrega'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002"}', true);

select lives_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla A'), 'entregada')$$,
  'recepción entrega la orden'
);

select isnt(
  (select retirada_en from public.ordenes where falla_reportada = 'Falla A'),
  null,
  'la entrega registra la fecha de retiro'
);

select throws_ok(
  $$update public.ordenes set accesorios = 'Cargador' where falla_reportada = 'Falla A'$$,
  'P0001', null,
  'una orden cerrada no se puede modificar'
);

-- ---------------------------------------------------------------------------
-- Administrador y borrados
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001"}', true);

select lives_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla B'), 'en_diagnostico')$$,
  'el administrador puede hacer transiciones de técnico'
);

select throws_ok(
  $$delete from public.ordenes where falla_reportada = 'Falla C'$$,
  '42501', null,
  'nadie borra órdenes'
);

select throws_ok(
  $$delete from public.clientes where telefono = '000-test'$$,
  '23503', null,
  'no se borra un cliente con órdenes'
);

select throws_ok(
  $$delete from public.historial_estados$$,
  '42501', null,
  'nadie borra el historial'
);

-- Una versión pendiente también queda fuera de vigencia al emitir otra.
select public.crear_presupuesto(id, '[{"tipo":"repuesto","descripcion":"X","cantidad":1,"precio_unitario":1}]')
from public.ordenes where falla_reportada = 'Falla B';
select public.cambiar_estado_orden(id, 'esperando_aprobacion')
from public.ordenes where falla_reportada = 'Falla B';
select public.crear_presupuesto(id, '[{"tipo":"repuesto","descripcion":"Y","cantidad":1,"precio_unitario":2}]')
from public.ordenes where falla_reportada = 'Falla B';

select throws_ok(
  $$select public.responder_presupuesto(p.id, 'aprobado')
    from public.presupuestos p join public.ordenes o on o.id = p.orden_id
    where o.falla_reportada = 'Falla B' and p.version = 1$$,
  'P0001', 'Solo se puede responder la última versión del presupuesto',
  'no se responde un presupuesto pendiente reemplazado'
);

select lives_ok(
  $$select public.responder_presupuesto(p.id, 'rechazado')
    from public.presupuestos p join public.ordenes o on o.id = p.orden_id
    where o.falla_reportada = 'Falla B' and p.version = 2$$,
  'se puede rechazar la última versión para devolver sin reparar'
);

select lives_ok(
  $$select public.cambiar_estado_orden((select id from public.ordenes where falla_reportada = 'Falla B'), 'devuelta_sin_reparar')$$,
  'la devolución sin reparar no requiere pruebas'
);

select * from finish();

rollback;
