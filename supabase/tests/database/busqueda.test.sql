begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('a3000000-0000-4000-8000-000000000001','busqueda@test.local'),
  ('a3000000-0000-4000-8000-000000000002','inactivo-busqueda@test.local');
insert into public.perfiles (id, nombre, rol, activo) values
  ('a3000000-0000-4000-8000-000000000001','Recepción','recepcion',true),
  ('a3000000-0000-4000-8000-000000000002','Inactivo','tecnico',false);

-- Más que max_rows. El primer equipo es el más antiguo en el listado descendente.
insert into public.clientes (nombre, telefono)
select 'LoteF3-' || lpad(i::text,4,'0'), 'TelF3-' || lpad(i::text,4,'0')
from generate_series(1,1051) i;
insert into public.equipos (cliente_id, tipo, numero_serie)
select id, 'PC', 'Serie%_' || right(nombre,4) from public.clientes where nombre like 'LoteF3-%' order by nombre;
insert into public.ordenes (cliente_id, equipo_id, falla_reportada)
select cliente_id, id, 'Prueba F3' from public.equipos
where cliente_id in (select id from public.clientes where nombre like 'LoteF3-%') order by numero_serie;

set local role anon;
select throws_ok($$select * from public.buscar_ordenes()$$, '42501', null, 'anon no busca órdenes');
select throws_ok($$select * from public.buscar_clientes('Lote')$$, '42501', null, 'anon no busca clientes');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002"}',true);
select is((select count(*) from public.buscar_ordenes()), 0::bigint, 'RLS oculta órdenes al personal inactivo');
select is((select count(*) from public.buscar_clientes('Lote')), 0::bigint, 'RLS oculta clientes al personal inactivo');

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001"}',true);

create temporary table objetivo as
select o.id, o.numero, e.codigo_interno from public.ordenes o join public.equipos e on e.id = o.equipo_id
where e.numero_serie = 'Serie%_0001';

select ok(exists (select 1 from public.buscar_ordenes(criterio) b join objetivo using (id)), nombre)
from (values
  ((select numero::text from objetivo), 'número exacto'),
  ((select '0000' || numero from objetivo), 'número con ceros iniciales'),
  ((select lower(codigo_interno) from objetivo), 'código interno'),
  ('serie%_0001', 'serie con signos literales'),
  ('LOTef3-0001', 'nombre del cliente'),
  ('telf3-0001', 'teléfono del cliente')
) casos(criterio,nombre);

select is((select count(*) from public.buscar_ordenes('Serie%0001')), 0::bigint, 'la búsqueda es literal');
select is((select count(*) from public.buscar_ordenes('LoteF3','entregada')), 0::bigint, 'el estado se aplica junto al texto');
select is((select nombre from public.buscar_clientes('telf3-1051')), 'LoteF3-1051', 'cliente fuera del primer lote');

with paginas as (
  select inicio, b.numero from generate_series(0,1050,25) inicio
  cross join lateral (select numero from public.buscar_ordenes('LoteF3','recibida')
                      order by numero desc limit 25 offset inicio) b
)
select ok(count(*) = 1051 and count(distinct numero) = 1051
          and min(numero) filter (where inicio=1050) = (select numero from objetivo),
          '43 páginas cubren todas las órdenes una sola vez en orden descendente') from paginas;

select is((select count(*) from public.buscar_ordenes('0000000000000000') where falla_reportada='Prueba F3'),
          0::bigint, 'los ceros solos no coinciden con cualquier número');
select is((select count(*) from public.buscar_clientes('  ')),0::bigint,'el alta no descarga clientes sin filtro');
select * from finish();
rollback;
