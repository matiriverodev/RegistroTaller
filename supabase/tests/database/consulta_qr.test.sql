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
create temporary table caso as select public.registrar_ingreso(gen_random_uuid(),'Dato privado',
 p_nombre=>'Cliente QR',p_telefono=>'123',p_tipo=>'Equipo') as ot;
select ok(not has_function_privilege('anon','public.gestionar_qr(uuid,boolean,uuid)','execute'),'sin emisión anónima');
select ok(not has_function_privilege('anon','public.consultar_qr(text,text)','execute'),'sin consulta directa');
select ok(not has_table_privilege('anon','public.enlaces_qr','select'),'sin enlaces anónimos');
select throws_ok($$select huella from enlaces_qr$$,'42501',null,'huella privada');
select throws_ok($$insert into enlaces_qr default values$$,'42501',null,'sin inserción directa');
select throws_ok($$select consultar_qr('','')$$,'42501',null,'consulta solo en servidor');
create temporary table primero as select version,encode(sha256(convert_to(secreto,'UTF8')),'hex') as huella
  from caso, lateral gestionar_qr(ot,true);
select is((select count(*) from primero),1::bigint,'recepción emite');
select throws_ok($$select gestionar_qr(ot,true) from caso$$,'P0001',null,'evita doble emisión');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select gestionar_qr(ot,false,version) from caso,primero$$,'42501',null,'técnico no revoca');
select throws_ok($$select gestionar_qr(ot,true,version) from caso,primero$$,'42501',null,'técnico no emite');
select is((select count(id) from enlaces_qr),0::bigint,'técnico no ve el enlace');
select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000003"}',true);
create temporary table segundo as select version,encode(sha256(convert_to(secreto,'UTF8')),'hex') as huella
  from caso, lateral gestionar_qr(ot,true,(select version from primero));
select throws_ok($$select gestionar_qr(ot,true,version) from caso,primero$$,'P0001',null,'versión obsoleta no reemplaza el nuevo');
reset role;
select is((select revocado_por from enlaces_qr where id=(select version from primero)),auth.uid(),'auditoría de reemplazo');
grant select on primero,segundo,caso to service_role;
set local role service_role;
select is((select count(*) from consultar_qr((select huella from primero),'a')),0::bigint,'anterior inválido');
select is((select count(*) from consultar_qr('inexistente','a')),0::bigint,'desconocido inválido');
select is((select estado from consultar_qr((select huella from segundo),'a')),'recibida','recepción visible');
reset role;
select cambiar_estado_orden(ot,'en_diagnostico') from caso;
create temporary table items as select '[{"tipo":"repuesto","descripcion":"Privado","cantidad":1,"precio_unitario":8}]'::jsonb as datos;
create temporary table v1 as select crear_presupuesto(ot,datos) as id from caso,items;
select is((select estado from consultar_qr((select huella from segundo),'a')),'en_diagnostico','v1 todavía privada');
select cambiar_estado_orden(ot,'esperando_aprobacion') from caso;
select responder_presupuesto(id,'rechazado','Interno') from v1;
update historial_estados set fecha=now()-interval '2 hours' where orden_id=(select ot from caso);
update presupuestos set respondido_en=now()-interval '1 hour' where id=(select id from v1);
select is((select estado from consultar_qr((select huella from segundo),'a')),'revision','rechazo requiere coordinación');
select is((select fecha from consultar_qr((select huella from segundo),'a')),now()-interval '1 hour','fecha de rechazo');
select crear_presupuesto(ot,datos) from caso,items;
select is((select estado from consultar_qr((select huella from segundo),'a')),'esperando_aprobacion','v2 pendiente');
select is((select fecha from consultar_qr((select huella from segundo),'a')),now(),'fecha de v2');
select cambiar_estado_orden(ot,'devuelta_sin_reparar') from caso;
select throws_ok($$select gestionar_qr(ot,true,version) from caso,segundo$$,'P0001',null,'no reemitir cerrada');
update ordenes set retirada_en=now()-interval '719 hours' where id=(select ot from caso);
select is((select estado from consultar_qr((select huella from segundo),'a')),'devuelta_sin_reparar','lectura tras cierre');
update ordenes set retirada_en=now()-interval '720 hours' where id=(select ot from caso);
select is((select count(*) from consultar_qr((select huella from segundo),'a')),0::bigint,'vencimiento a 30 días');
update perfiles set activo=false where id=auth.uid();
select throws_ok($$select gestionar_qr(ot,false,version) from caso,segundo$$,'42501',null,'inactivo no revoca');
update perfiles set activo=true where id=auth.uid();
select lives_ok($$select gestionar_qr(ot,false,version) from caso,segundo$$,'revocación tras cierre');
insert into limites_qr values('saturado',date_trunc('minute',clock_timestamp()),30);
select is((select estado from consultar_qr('','saturado')),'limite','límite por origen');
select * from finish();
rollback;
