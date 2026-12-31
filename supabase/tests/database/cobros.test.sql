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
create temporary table ejemplo as select public.registrar_ingreso(gen_random_uuid(),'Falla',
  p_nombre=>'Cliente caja',p_telefono=>'123',p_tipo=>'Radio') as ot,
  gen_random_uuid() as sena,gen_random_uuid() as pago,gen_random_uuid() as reversion;
select is(public.registrar_cobro(sena,ot,'sena',30000,'efectivo'),sena,'seña al ingresar') from ejemplo;
select is(public.registrar_cobro(sena,ot,'sena',30000,'efectivo'),sena,'reintento idempotente') from ejemplo;
select throws_ok($$select public.registrar_cobro(sena,ot,'sena',40000,'efectivo') from ejemplo$$,'P0001',null,'no cambiar un reintento');
select throws_ok($$select public.registrar_cobro(pago,ot,'pago',100,'debito') from ejemplo$$,'P0001',null,'sin aprobación solo seña');
select throws_ok($$select public.registrar_cobro(pago,ot,'sena',0,'credito') from ejemplo$$,'P0001',null,'no ingresar cero');
select throws_ok($$select public.registrar_cobro(pago,ot,'sena',10.001,'credito') from ejemplo$$,'P0001',null,'no redondear un importe inválido');
select throws_ok($$delete from public.cobros$$,'42501',null,'no borrar movimientos');
select throws_ok($$update public.cobros set importe=1$$,'42501',null,'no sobrescribir movimientos');
select throws_ok($$insert into public.cobros default values$$,'42501',null,'no saltar la función');
select throws_ok($$select * from public.cierre_diario(current_date)$$,'42501',null,'recepción no consulta el cierre');
reset role;
insert into public.presupuestos(orden_id,version,total,respuesta)
  select ot,1,80000,'rechazado' from ejemplo;
insert into public.presupuestos(orden_id,version,total) select ot,2,100000 from ejemplo;
set local role authenticated;
select ok(saldo is null and cobrado=30000 and acordado is null,'rechazado y pendiente no generan deuda')
  from public.saldos_ordenes join ejemplo on orden_id=ot;
reset role;
update public.presupuestos set respuesta='aprobado' where orden_id=(select ot from ejemplo) and version=2;
set local role authenticated;
select is(saldo,70000::numeric,'aplicar la seña una sola vez') from public.saldos_ordenes join ejemplo on orden_id=ot;
select is(public.registrar_cobro(pago,ot,'pago',70000,'transferencia'),pago,'completar saldo') from ejemplo;
select is(saldo,0::numeric,'saldo cero') from public.saldos_ordenes join ejemplo on orden_id=ot;
select public.registrar_cobro(gen_random_uuid(),ot,'pago',123.45,'mercado_pago') from ejemplo;
select ok(saldo=-123.45 and cliente='Cliente caja' and version=2,'excedente a favor del cliente') from public.saldos_ordenes join ejemplo on orden_id=ot;
select public.registrar_cobro(gen_random_uuid(),ot,'reversion',p_revierte=>id,p_motivo=>'Corrección')
  from public.cobros join ejemplo on orden_id=ot where medio='mercado_pago';
select is(public.registrar_cobro(reversion,ot,'reversion',p_revierte=>pago,p_motivo=>'Duplicado'),reversion,'reversión') from ejemplo;
select is(public.registrar_cobro(reversion,ot,'reversion',p_revierte=>pago,p_motivo=>'Duplicado'),reversion,'reintento de reversión') from ejemplo;
select is(saldo,70000::numeric,'restaurar el saldo') from public.saldos_ordenes join ejemplo on orden_id=ot;
select throws_ok($$select public.registrar_cobro(gen_random_uuid(),ot,'reversion',p_revierte=>pago,p_motivo=>'Otra') from ejemplo$$,'P0001',null,'no revertir dos veces');
select throws_ok($$select public.registrar_cobro(gen_random_uuid(),ot,'reversion',p_revierte=>reversion,p_motivo=>'Otra') from ejemplo$$,'P0001',null,'no revertir una reversión');
select ok(revertido and responsable=auth.uid(),'historial con autor y marca') from public.historial_cobros join ejemplo on id=pago;
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002"}',true);
select is((select count(*) from public.cobros),0::bigint,'técnico sin acceso a movimientos');
select is((select count(*) from public.saldos_ordenes),0::bigint,'técnico sin saldos');
select throws_ok($$select public.registrar_cobro(gen_random_uuid(),ot,'pago',1,'debito') from ejemplo$$,'42501',null,'técnico sin cobros');
reset role;
update public.presupuestos set total=0 where orden_id=(select ot from ejemplo) and version=2;
update public.cobros set fecha=case when concepto='reversion' then '2031-04-11 03:00:00+00'::timestamptz else '2031-04-11 02:59:59+00'::timestamptz end where orden_id=(select ot from ejemplo);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000003"}',true);
select is(saldo,-30000::numeric,'cero aprobado acredita la seña') from public.saldos_ordenes join ejemplo on orden_id=ot;
select is(neto,100123.45::numeric,'antes de medianoche local') from public.cierre_diario('2031-04-10') where medio is null;
select is(neto,-70123.45::numeric,'reversiones al día siguiente') from public.cierre_diario('2031-04-11') where medio is null;
select is(neto,-70000::numeric,'mismo medio al revertir') from public.cierre_diario('2031-04-11') where medio='transferencia';
select lives_ok($$select public.registrar_cobro(gen_random_uuid(),ot,'pago',100,'debito') from ejemplo$$,'administración puede cobrar');
reset role;
update public.perfiles set activo=false where id=auth.uid();
set local role authenticated;
select throws_ok($$select public.registrar_cobro(gen_random_uuid(),ot,'pago',1,'credito') from ejemplo$$,'42501',null,'perfil inactivo');
select is((select count(*) from public.historial_cobros),0::bigint,'perfil inactivo sin historial');
select ok(not has_function_privilege('anon','public.registrar_cobro(uuid,uuid,text,numeric,public.medio_cobro,uuid,text)','execute'),'sin ejecución anónima');
select * from finish();
rollback;
