begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email) values
 ('b1000000-0000-4000-8000-000000000001','caja@test.local'),
 ('b1000000-0000-4000-8000-000000000002','reparador@test.local'),
 ('b1000000-0000-4000-8000-000000000003','cierre@test.local');
insert into public.perfiles(id,nombre,rol) values
 ('b1000000-0000-4000-8000-000000000001','Caja','recepcion'),
 ('b1000000-0000-4000-8000-000000000002','Taller','tecnico'),
 ('b1000000-0000-4000-8000-000000000003','Cierre','admin');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000001"}',true);
create temporary table casos as select n,public.registrar_ingreso(gen_random_uuid(),'Prueba',
 p_nombre=>'Asig prueba',p_telefono=>'123',p_tipo=>'Equipo') as ot,
 'b1000000-0000-4000-8000-000000000002'::uuid as tecnico,
 'b1000000-0000-4000-8000-000000000003'::uuid as administrador from generate_series(1,3) n;
select is((select count(*) from public.buscar_ordenes_tecnico('Asig prueba','sin')),3::bigint,'ingreso sin asignar');
select ok(not has_function_privilege('anon','public.asignar_tecnico(uuid,uuid,bigint)','execute'),'sin acceso anónimo');
select throws_ok($$insert into public.asignaciones default values$$,'42501',null,'insert directo denegado');
select throws_ok($$update public.asignaciones set fecha=now()$$,'42501',null,'historial inmutable');
select throws_ok($$delete from public.asignaciones$$,'42501',null,'prohibido borrar');
select throws_ok($$select public.asignar_tecnico(ot,auth.uid(),0) from casos where n=1$$,'P0001',null,'recepción no es técnico');
select throws_ok($$select * from public.carga_tecnicos()$$,'42501',null,'carga global privada');
select throws_ok($$select * from public.resumen_panel_tecnico(current_date,current_date,'{}','')$$,'42501',null,'panel privado');
create temporary table primera as select public.asignar_tecnico(ot,tecnico,0) as v from casos where n=1;
select throws_ok($$select public.asignar_tecnico(ot,administrador,0) from casos where n=1$$,'P0001','Otra persona cambió la asignación. Actualizá la orden antes de continuar.','detecta versión vencida');
select is((select count(*) from public.historial_estados join casos on ot=orden_id where n=1),1::bigint,'no agrega estados');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select public.asignar_tecnico(ot,administrador,v) from casos,primera where n=1$$,'42501',null,'técnico no reasigna');
select throws_ok($$select public.asignar_tecnico(ot,administrador,0) from casos where n=2$$,'42501',null,'técnico no asigna a otro');
select lives_ok($$select public.asignar_tecnico(ot,auth.uid(),0) from casos where n=2$$,'tomar sin asignar');
select public.cambiar_estado_orden(ot,'en_diagnostico') from casos where n=3;
select is((select tecnico from public.responsables_ordenes where orden_id=(select ot from casos where n=3)),auth.uid(),'diagnóstico asigna al iniciador');
select is((select count(*) from public.buscar_ordenes_tecnico('Asig prueba','mis','recibida')),2::bigint,'mis órdenes filtradas por estado');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000003"}',true);
select public.asignar_tecnico(ot,auth.uid(),v) from casos,primera where n=1;
select ok(a.autor=auth.uid() and a.anterior=c.tecnico and a.tecnico=auth.uid(),'autor y reemplazo') from public.asignaciones a join casos c on ot=orden_id where n=1 and a.anterior is not null;
select is((select count(*) from public.responsables_ordenes join casos on ot=orden_id where n=1),1::bigint,'un solo responsable vigente');
select is((select cantidad from public.resumen_panel_tecnico(current_date,current_date,'{}','mis') where grupo='recibida'),1::bigint,'resumen por responsable');
reset role;
update public.asignaciones set fecha=(select creado_en from public.ordenes where id=orden_id)+interval '4 hours' where id=(select v from primera);
update public.perfiles set activo=false where id=(select tecnico from casos limit 1);
set local role authenticated;
select is((select mediana_horas from public.carga_tecnicos() where tecnico=auth.uid()),4::double precision,'primera asignación sin reiniciar al reasignar');
select is((select count(*) from public.buscar_ordenes_tecnico('Asig prueba','reasignar')),2::bigint,'pendientes por desactivación');
select throws_ok($$select public.cambiar_estado_orden(ot,'en_diagnostico') from casos where n=2$$,'P0001',null,'exige técnico activo');
select throws_ok($$select public.asignar_tecnico(ot,c.tecnico,r.version) from casos c join public.responsables_ordenes r on ot=r.orden_id where n=1$$,'P0001',null,'destino inactivo');
select public.cambiar_estado_orden(ot,'devuelta_sin_reparar') from casos where n=3;
select is((select count(*) from public.buscar_ordenes_tecnico('Asig prueba','reasignar')),1::bigint,'cerrada fuera de pendientes');
select throws_ok($$select public.asignar_tecnico(ot,auth.uid(),r.version) from casos join public.responsables_ordenes r on ot=r.orden_id where n=3$$,'P0001',null,'no reasignar cerrada');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002"}',true);
select is((select count(*) from public.asignaciones),0::bigint,'inactivo no lee');
select throws_ok($$select public.asignar_tecnico(ot,auth.uid(),0) from casos where n=1$$,'42501',null,'inactivo no opera');
select * from finish();
rollback;
