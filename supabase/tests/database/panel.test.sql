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
select throws_ok($$select * from public.resumen_panel(current_date,current_date)$$,'42501',null,'recepción sin resumen');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select * from public.ordenes_panel(current_date,current_date)$$,'42501',null,'técnico sin detalle');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select * from public.resumen_panel(current_date,current_date-1)$$,'P0001',null,'rango invertido');
select ok(not has_function_privilege('anon','public.resumen_panel(date,date,jsonb)','execute'),'sin resumen anónimo');
create temporary table casos as
select n,public.registrar_ingreso(gen_random_uuid(),'Falla',p_nombre=>'Panel',p_telefono=>'123',p_tipo=>'Radio') as ot
from generate_series(1,6) n;
reset role;
update public.ordenes set creado_en='2035-06-10 03:00Z' where id in (select ot from casos);
update public.ordenes set estado='entregada',pruebas='OK' where id in (select ot from casos where n<=2);
update public.ordenes set estado='devuelta_sin_reparar' where id=(select ot from casos where n=3);
update public.historial_estados h set fecha='2035-06-10 03:00Z'::timestamptz + n*interval '2 hours'
from casos where ot=h.orden_id and h.estado_nuevo='entregada';
update public.historial_estados set fecha='2035-06-11 03:00Z' where orden_id=(select ot from casos where n=3) and estado_nuevo='devuelta_sin_reparar';
update public.ordenes set estado='esperando_aprobacion' where id in (select ot from casos where n in (4,5));
insert into public.presupuestos(orden_id,version,total,respuesta)
select ot,1,80000,'rechazado' from casos where n in (4,5);
insert into public.presupuestos(orden_id,version,total) select ot,2,100000 from casos where n=5;
insert into public.presupuestos(orden_id,version,total,respuesta)
select ot,1,100000,'aprobado' from casos where n in (1,2);
update public.ordenes set estado='esperando_repuesto' where id=(select ot from casos where n=6);
update public.ordenes set estado='en_reparacion' where id=(select ot from casos where n=6);
update public.ordenes set estado='esperando_repuesto' where id=(select ot from casos where n=6);
update public.historial_estados set fecha=now()-interval '10 days' where orden_id=(select ot from casos where n=6);
update public.historial_estados set fecha=now()-interval '50 hours' where id=(select max(id) from public.historial_estados where orden_id=(select ot from casos where n=6));
update public.ordenes set diagnostico='Edición posterior' where id=(select ot from casos where n=6);
set local role authenticated;
select public.registrar_cobro(gen_random_uuid(),ot,'sena',30000,'efectivo') from casos where n=1;
select public.registrar_cobro(gen_random_uuid(),ot,'pago',105000,'debito') from casos where n=2;
select public.registrar_cobro(gen_random_uuid(),ot,'sena',500,'efectivo') from casos where n=5;
select public.registrar_cobro(gen_random_uuid(),ot,'reversion',p_revierte=>id,p_motivo=>'Error')
from casos join public.cobros on ot=orden_id where n=5;
reset role;
update public.cobros set fecha=case when importe=500 then '2035-06-10 02:59Z'::timestamptz else '2035-06-10 03:00Z'::timestamptz end where orden_id in (select ot from casos);
set local role authenticated;
create temporary table detalle as select * from public.ordenes_panel('2035-06-10','2035-06-10','{"esperando_repuesto":48}');
create temporary table resumen as select * from public.resumen_panel('2035-06-10','2035-06-10','{"esperando_repuesto":48}');
select is(cantidad,6::bigint,'ingresos del día') from resumen where grupo='ingresos';
select is(cantidad,2::bigint,'entregas') from resumen where grupo='entregada';
select is(mediana_horas,3::double precision,'mediana entre dos entregas') from resumen where grupo='entregada';
select is((select count(*) from detalle where grupo='devuelta_sin_reparar'),0::bigint,'excluir medianoche siguiente');
select is(cantidad,1::bigint,'devolución al día siguiente') from public.resumen_panel('2035-06-11','2035-06-11') where grupo='devuelta_sin_reparar';
select is((select horas from detalle join casos on orden_id=ot where n=6 and grupo='demora_esperando_repuesto'),50::numeric,'solo última espera sin reiniciar al editar');
select is((select grupo from detalle join casos on orden_id=ot where n=4 and grupo in ('pendiente','rechazado')),'rechazado','rechazo separado');
select is((select grupo from detalle join casos on orden_id=ot where n=5 and grupo in ('pendiente','rechazado')),'pendiente','última versión reemplaza rechazo');
select is(importe,(select neto from public.cierre_diario('2035-06-10') where medio is null),'conciliar cierre') from resumen where grupo='dia';
select is(importe,134500::numeric,'neto con reversión') from resumen where grupo='periodo';
select is(importe,29500::numeric,'seña revertida por fecha real') from resumen where grupo='senas';
select is(importe,135000::numeric,'acumulado del mes') from resumen where grupo='mes';
select is((select sum(importe) from detalle join casos on orden_id=ot where grupo='deuda'),70000::numeric,'deuda sin descontar crédito de otra orden');
select * from finish();
rollback;
