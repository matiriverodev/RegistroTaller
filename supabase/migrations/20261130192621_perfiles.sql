-- Perfiles del personal del taller: un perfil por cada usuario de autenticación.

create type public.rol_usuario as enum ('admin', 'recepcion', 'tecnico');

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  rol public.rol_usuario not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

comment on table public.perfiles is 'Datos del personal: nombre, rol y estado activo de cada usuario';

alter table public.perfiles enable row level security;

-- true si el usuario autenticado tiene perfil de administrador activo.
create or replace function public.es_admin()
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
      and rol = 'admin'
      and activo
  );
$$;

revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to authenticated;

-- Cada usuario lee su propio perfil; los administradores leen todos.
create policy "perfiles_select" on public.perfiles
  for select to authenticated
  using (id = auth.uid() or public.es_admin());
