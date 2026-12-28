begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('a1000000-0000-4000-8000-000000000001', 'ingreso@test.local'),
  ('a1000000-0000-4000-8000-000000000002', 'taller@test.local'),
  ('a1000000-0000-4000-8000-000000000003', 'gestion@test.local');
insert into public.perfiles (id, nombre, rol, activo) values
  ('a1000000-0000-4000-8000-000000000001', 'Ingreso', 'recepcion', true),
  ('a1000000-0000-4000-8000-000000000002', 'Taller', 'tecnico', true),
  ('a1000000-0000-4000-8000-000000000003', 'Gestión', 'admin', true);

create function pg_temp.conteos() returns bigint[] language sql as $$
  select array[(select count(*) from public.clientes), (select count(*) from public.equipos),
               (select count(*) from public.ordenes), (select count(*) from public.historial_estados)]
$$;

-- Fallar después de la escritura y del trigger de historial.
create function pg_temp.fallar_ingreso() returns trigger language plpgsql as $$
begin
  raise exception 'Fallo de prueba al finalizar';
end;
$$;
create trigger simular_fallo after insert on public.ordenes
  for each row when (new.falla_reportada = 'Fallo simulado')
  execute function pg_temp.fallar_ingreso();

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001"}', true);

create temporary table inicial as select pg_temp.conteos() as n;
create temporary table ingreso as
  select public.registrar_ingreso('10000000-0000-4000-8000-000000000001', 'Falla inicial',
    p_nombre => 'Cliente ingreso', p_telefono => '100', p_tipo => 'Tablet') as id;

select is(public.registrar_ingreso('10000000-0000-4000-8000-000000000001', 'Falla inicial',
    p_nombre => 'Cliente ingreso', p_telefono => '100', p_tipo => 'Tablet'),
    (select id from ingreso), 'la respuesta perdida se recupera sin duplicar');

select throws_ok(
  $$select public.registrar_ingreso('10000000-0000-4000-8000-000000000001', 'Otra falla',
    p_nombre => 'Cliente ingreso', p_telefono => '100', p_tipo => 'Tablet')$$,
  'P0001', null, 'no se reutiliza la solicitud para otros datos');

select lives_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Equipo propio', cliente_id, equipo_id)
    from public.ordenes join ingreso using (id)$$, 'equipo existente del cliente');
select lives_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Equipo nuevo', cliente_id, p_tipo => 'PC')
    from public.ordenes join ingreso using (id)$$, 'equipo nuevo del cliente');

select is(pg_temp.conteos(), (select array[n[1]+1,n[2]+2,n[3]+3,n[4]+3] from inicial),
          'tres ingresos y un reintento dejan un cliente, dos equipos y tres órdenes con historial');
select is((select count(distinct orden_id) from public.historial_estados h
           join public.ordenes o on o.id = h.orden_id
           where o.creado_por = auth.uid() and h.usuario_id = auth.uid()
             and estado_anterior is null and estado_nuevo = 'recibida'),
          3::bigint, 'cada orden tiene su evento inicial');

insert into public.clientes (nombre, telefono) values ('Otro ingreso', '100-otro');
create temporary table antes as select pg_temp.conteos() as n;
select throws_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Ajeno',
      (select id from public.clientes where telefono = '100-otro'), equipo_id)
    from public.ordenes join ingreso using (id)$$,
  'P0001', 'El equipo no pertenece al cliente de la orden', 'se rechaza un equipo ajeno');
select throws_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Sin equipo', p_nombre => 'X', p_telefono => '1')$$,
  'P0001', null, 'no se crea el cliente sin datos de equipo');
select throws_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Fallo simulado',
    p_nombre => 'X', p_telefono => '1', p_tipo => 'PC')$$,
  'P0001', 'Fallo de prueba al finalizar', 'falla la última escritura');

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Sin permiso',
    p_nombre => 'X', p_telefono => '1', p_tipo => 'PC')$$,
  '42501', null, 'el técnico no registra ingresos');
select is(pg_temp.conteos(), (select n from antes), 'ningún fallo deja registros parciales');

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003"}', true);
select lives_ok(
  $$select public.registrar_ingreso(gen_random_uuid(), 'Ingreso admin',
    p_nombre => 'Admin', p_telefono => '1', p_tipo => 'PC')$$, 'el administrador puede registrar ingresos');
select * from finish();
rollback;
