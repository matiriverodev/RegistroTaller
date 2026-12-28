begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

select ok(not public and file_size_limit = 5242880, 'bucket privado de 5 MiB')
from storage.buckets where id = 'orden-fotos';
select is(allowed_mime_types, array['image/jpeg','image/png','image/webp','image/heic'],
          'formatos del bucket') from storage.buckets where id = 'orden-fotos';

insert into auth.users (id,email) values
  ('a4000000-0000-4000-8000-000000000001','fotos@test.local'),
  ('a4000000-0000-4000-8000-000000000002','tecnico-fotos@test.local');
insert into public.perfiles (id,nombre,rol,activo) values
  ('a4000000-0000-4000-8000-000000000001','Fotos','recepcion',true),
  ('a4000000-0000-4000-8000-000000000002','Taller','tecnico',true);

insert into public.clientes (nombre,telefono) values ('Cliente fotos','fotos-test');
insert into public.equipos (cliente_id,tipo)
select id,'PC' from public.clientes where telefono='fotos-test';
insert into public.ordenes (id,cliente_id,equipo_id,falla_reportada)
select 'b4000000-0000-4000-8000-000000000001', c.id, e.id, 'Prueba de fotos'
from public.clientes c join public.equipos e on e.cliente_id=c.id where c.telefono='fotos-test';

-- Metadatos ficticios, sin archivos reales. Se revierten al finalizar la prueba.
insert into storage.objects (bucket_id,name,owner_id,metadata)
select 'orden-fotos', carpeta || '/' || archivo, propietario,
       jsonb_build_object('size',tamano,'mimetype',tipo)
from (values
 ('b4000000-0000-4000-8000-000000000001','ok.png','a4000000-0000-4000-8000-000000000001',5242880,'image/png'),
 ('b4000000-0000-4000-8000-000000000001','ajena.png','a4000000-0000-4000-8000-000000000002',100,'image/png'),
 ('b4000000-0000-4000-8000-000000000002','otra.png','a4000000-0000-4000-8000-000000000001',100,'image/png'),
 ('b4000000-0000-4000-8000-000000000001','grande.png','a4000000-0000-4000-8000-000000000001',5242881,'image/png'),
 ('b4000000-0000-4000-8000-000000000001','vacia.jpg','a4000000-0000-4000-8000-000000000001',0,'image/jpeg'),
 ('b4000000-0000-4000-8000-000000000001','texto.png','a4000000-0000-4000-8000-000000000001',100,'text/plain'),
 ('b4000000-0000-4000-8000-000000000001','tardia.jpg','a4000000-0000-4000-8000-000000000001',100,'image/jpeg')
) f(carpeta,archivo,propietario,tamano,tipo);

set local role anon;
select throws_ok($$select * from public.estado_foto('x')$$,'42501',null,'sin sesión no se consulta una foto');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a4000000-0000-4000-8000-000000000002"}',true);
select throws_ok(
  $$insert into public.orden_fotos (orden_id,ruta) values
    ('b4000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001/ajena.png')$$,
  '42501',null,'un técnico no registra una foto');

select set_config('request.jwt.claims','{"sub":"a4000000-0000-4000-8000-000000000001"}',true);
select throws_ok(
  format('insert into public.orden_fotos (orden_id,ruta) values (%L,%L)',
     'b4000000-0000-4000-8000-000000000001',ruta),
  'P0001','La foto no existe o no corresponde al ingreso',caso)
from (values
  ('b4000000-0000-4000-8000-000000000001/falta.jpg','objeto inexistente'),
  ('b4000000-0000-4000-8000-000000000001/ajena.png','objeto de otro usuario'),
  ('b4000000-0000-4000-8000-000000000002/otra.png','objeto de otra orden'),
  ('b4000000-0000-4000-8000-000000000001/grande.png','objeto demasiado grande'),
  ('b4000000-0000-4000-8000-000000000001/vacia.jpg','objeto vacío'),
  ('b4000000-0000-4000-8000-000000000001/texto.png','tipo no admitido')
) fallos(ruta,caso);

select ok(existe and propia and not registrada,'se identifica la carga sin referencia')
from public.estado_foto('b4000000-0000-4000-8000-000000000001/ok.png');
select lives_ok(
  $$insert into public.orden_fotos (orden_id,ruta) values
    ('b4000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001/ok.png')$$,
  'recepción registra una foto de exactamente 5 MiB');
select ok(existe and propia and registrada,'el reintento reconoce la referencia existente')
from public.estado_foto('b4000000-0000-4000-8000-000000000001/ok.png');

select set_config('request.jwt.claims','{"sub":"a4000000-0000-4000-8000-000000000002"}',true);
select public.cambiar_estado_orden('b4000000-0000-4000-8000-000000000001','en_diagnostico');
select set_config('request.jwt.claims','{"sub":"a4000000-0000-4000-8000-000000000001"}',true);
select public.cambiar_estado_orden('b4000000-0000-4000-8000-000000000001','devuelta_sin_reparar');
select throws_ok(
  $$insert into public.orden_fotos (orden_id,ruta) values
    ('b4000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001/tardia.jpg')$$,
  'P0001','La orden está cerrada o no existe','no se registra una carga tras el cierre');
select * from finish();
rollback;
