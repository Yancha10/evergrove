-- Evergrove · recuerdos en la nube
-- -----------------------------------------------------------------------------
-- Solo añade cosas nuevas (tablas eg_mem_*, funciones eg_mem_* y el depósito de
-- archivos «recuerdos»); no toca las tablas de amigos ni nada existente.
--
-- Diseño:
--  * Nadie lee ni escribe las tablas directamente (RLS sin políticas). Todo pasa por
--    funciones que comprueban auth.uid() (identidad anónima del navegador).
--  * Un recuerdo es privado hasta que su dueño lo hace público; entonces queda
--    «pendiente» y solo lo ven los demás cuando alguien lo revisa y lo marca
--    «publicado» (desde el panel de Supabase). Si cambia, vuelve a revisión.
--  * Tres avisos de personas distintas lo retiran solo hasta que se revise.
--  * Familia: el dueño crea un código de invitación de 7 días; quien lo usa puede
--    editar el recuerdo (no borrarlo ni cambiar quién lo cuida).
--  * Visitas: una por persona y día; se cuentan las de los últimos 7 días.
--  * Velas y flores de otros: duran 7 días; máximo 20 por persona y día.
--  * «Borrar mis datos»: borra lo que es solo tuyo y tu identidad.
-- -----------------------------------------------------------------------------

create table if not exists public.eg_mem (
  id text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  owner uuid not null references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  x double precision not null default 0,
  z double precision not null default 0,
  yaw double precision not null default 0,
  status text not null default 'privado' check (status in ('privado', 'pendiente', 'publicado', 'retirado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(data) < 200000)
);
create index if not exists eg_mem_owner on public.eg_mem (owner);

create table if not exists public.eg_mem_family (
  memorial text not null references public.eg_mem (id) on delete cascade,
  member uuid not null references auth.users (id) on delete cascade,
  primary key (memorial, member)
);
create index if not exists eg_mem_family_member on public.eg_mem_family (member);

create table if not exists public.eg_mem_invites (
  code text primary key,
  memorial text not null references public.eg_mem (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);

create table if not exists public.eg_mem_visits (
  memorial text not null references public.eg_mem (id) on delete cascade,
  visitor uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  primary key (memorial, visitor, day)
);

create table if not exists public.eg_mem_offerings (
  id bigint generated always as identity primary key,
  memorial text not null references public.eg_mem (id) on delete cascade,
  giver uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('vela', 'flor', 'estrella', 'hueso', 'pluma')),
  created_at timestamptz not null default now()
);
create index if not exists eg_mem_offerings_m on public.eg_mem_offerings (memorial, created_at);

create table if not exists public.eg_mem_reports (
  memorial text not null references public.eg_mem (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now(),
  primary key (memorial, reporter)
);

alter table public.eg_mem enable row level security;
alter table public.eg_mem_family enable row level security;
alter table public.eg_mem_invites enable row level security;
alter table public.eg_mem_visits enable row level security;
alter table public.eg_mem_offerings enable row level security;
alter table public.eg_mem_reports enable row level security;
revoke all on public.eg_mem, public.eg_mem_family, public.eg_mem_invites, public.eg_mem_visits, public.eg_mem_offerings, public.eg_mem_reports from anon, authenticated;

-- ¿Puede editar? dueño o familia
create or replace function public.eg_mem_can_edit(p_id text, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_mem m where m.id = p_id and m.owner = p_user)
      or exists (select 1 from public.eg_mem_family f where f.memorial = p_id and f.member = p_user);
$$;

-- Ayudas para las políticas del depósito (las tablas no se pueden leer directamente)
create or replace function public.eg_mem_file_read(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_mem m where m.id = p_id and (m.status = 'publicado' or public.eg_mem_can_edit(m.id, auth.uid())));
$$;
create or replace function public.eg_mem_file_write(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.eg_mem_can_edit(p_id, auth.uid())
     and (select count(*) from storage.objects o where o.bucket_id = 'recuerdos' and (storage.foldername(o.name))[1] = p_id) < 80;
$$;
create or replace function public.eg_mem_file_delete(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_mem m where m.id = p_id and m.owner = auth.uid());
$$;

-- Archivos de mis recuerdos: el navegador los borra con la API antes de eg_forget_me()
create or replace function public.eg_mem_my_files()
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o join public.eg_mem m on m.id = (storage.foldername(o.name))[1]
   where o.bucket_id = 'recuerdos' and m.owner = auth.uid();
$$;

-- Guardar (crear o actualizar)
create or replace function public.eg_mem_save(p_id text, p_data jsonb, p_x double precision, p_z double precision, p_yaw double precision, p_public boolean)
returns table (id text, status text) language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); st text := case when p_public then 'pendiente' else 'privado' end;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if pg_column_size(p_data) >= 200000 then raise exception 'demasiado_grande'; end if;
  if p_id is not null and exists (select 1 from public.eg_mem m where m.id = p_id) then
    if not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
    update public.eg_mem m set data = p_data, x = p_x, z = p_z, yaw = p_yaw,
      status = case when m.status = 'retirado' then 'retirado' else st end, updated_at = now()
      where m.id = p_id;
    return query select m.id, m.status from public.eg_mem m where m.id = p_id;
  else
    if (select count(*) from public.eg_mem m where m.owner = me) >= 50 then raise exception 'demasiados'; end if;
    return query insert into public.eg_mem as m (id, owner, data, x, z, yaw, status)
      values (coalesce(left(p_id, 40), substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)), me, p_data, p_x, p_z, p_yaw, st)
      returning m.id, m.status;
  end if;
end $$;

-- Mis recuerdos (dueño o familia)
create or replace function public.eg_mem_mine()
returns table (id text, data jsonb, x double precision, z double precision, yaw double precision, status text, role text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.data, m.x, m.z, m.yaw, m.status, case when m.owner = auth.uid() then 'owner' else 'family' end
    from public.eg_mem m
   where m.owner = auth.uid() or exists (select 1 from public.eg_mem_family f where f.memorial = m.id and f.member = auth.uid());
$$;

-- Un recuerdo: publicado, o mío
create or replace function public.eg_mem_get(p_id text)
returns table (id text, data jsonb, x double precision, z double precision, yaw double precision, status text, mine boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.data, m.x, m.z, m.yaw, m.status, coalesce(public.eg_mem_can_edit(m.id, auth.uid()), false)
    from public.eg_mem m
   where m.id = p_id and (m.status = 'publicado' or public.eg_mem_can_edit(m.id, auth.uid()));
$$;

-- Ficha pública sin identidad (para la ficha ligera y quien abre un enlace)
create or replace function public.eg_mem_public(p_id text)
returns table (id text, data jsonb, x double precision, z double precision, yaw double precision)
language sql stable security definer set search_path = '' as $$
  select m.id, m.data, m.x, m.z, m.yaw from public.eg_mem m where m.id = p_id and m.status = 'publicado';
$$;

-- Familia
create or replace function public.eg_mem_invite(p_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c text := ''; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if not exists (select 1 from public.eg_mem m where m.id = p_id and m.owner = me) then raise exception 'no_permitido'; end if;
  delete from public.eg_mem_invites i where i.expires_at < now();
  for i in 1..8 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
  insert into public.eg_mem_invites (code, memorial) values (c, p_id);
  return c;
end $$;

create or replace function public.eg_mem_join(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mid text;
begin
  if me is null then raise exception 'sin identidad'; end if;
  select i.memorial into mid from public.eg_mem_invites i where i.code = upper(btrim(p_code)) and i.expires_at > now();
  if mid is null then raise exception 'codigo'; end if;
  insert into public.eg_mem_family (memorial, member) values (mid, me) on conflict do nothing;
  return mid;
end $$;

-- Visitas
create or replace function public.eg_mem_visit(p_id text)
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if exists (select 1 from public.eg_mem m where m.id = p_id and (m.status = 'publicado' or public.eg_mem_can_edit(p_id, me))) then
    insert into public.eg_mem_visits (memorial, visitor) values (p_id, me) on conflict do nothing;
  end if;
  return (select count(distinct v.visitor)::int from public.eg_mem_visits v where v.memorial = p_id and v.day > current_date - 7);
end $$;

-- Velas y flores de otros
create or replace function public.eg_mem_offer(p_id text, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if not exists (select 1 from public.eg_mem m where m.id = p_id and m.status = 'publicado') and not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
  if (select count(*) from public.eg_mem_offerings o where o.giver = me and o.created_at > now() - interval '1 day') >= 20 then raise exception 'despacio'; end if;
  insert into public.eg_mem_offerings (memorial, giver, kind) values (p_id, me, p_kind);
end $$;

create or replace function public.eg_mem_offerings(p_id text)
returns table (kind text, n integer) language sql stable security definer set search_path = '' as $$
  select o.kind, count(*)::int from public.eg_mem_offerings o
   where o.memorial = p_id and o.created_at > now() - interval '7 days'
     and exists (select 1 from public.eg_mem m where m.id = p_id and (m.status = 'publicado' or public.eg_mem_can_edit(p_id, auth.uid())))
   group by o.kind;
$$;

-- Avisos
create or replace function public.eg_mem_report(p_id text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sin identidad'; end if;
  insert into public.eg_mem_reports (memorial, reporter, reason) values (p_id, me, left(coalesce(p_reason, ''), 300)) on conflict do nothing;
  if (select count(*) from public.eg_mem_reports r where r.memorial = p_id) >= 3 then
    update public.eg_mem m set status = 'retirado' where m.id = p_id and m.status = 'publicado';
  end if;
end $$;

-- Borrar mis datos (recuerdos propios, familia, visitas, ofrendas, avisos, amigos e identidad)
create or replace function public.eg_forget_me()
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if exists (select 1 from public.eg_mem_my_files()) then raise exception 'quedan_archivos'; end if; -- Supabase solo deja borrarlos con su API
  delete from public.eg_mem m where m.owner = me;
  delete from auth.users u where u.id = me; -- en cascada: familia, visitas, ofrendas, avisos, perfiles y mensajes de amigos
end $$;

-- Permisos: solo personas con identidad (también anónima) usan las funciones; la ficha pública, cualquiera.
-- Las ayudas del depósito solo dicen sí o no sobre quien pregunta.
revoke all on function public.eg_mem_can_edit(text, uuid) from public, anon, authenticated;
revoke all on function public.eg_mem_file_read(text) from public;
grant execute on function public.eg_mem_file_read(text) to anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['eg_mem_file_write(text)', 'eg_mem_file_delete(text)', 'eg_mem_my_files()', 'eg_mem_save(text,jsonb,double precision,double precision,double precision,boolean)', 'eg_mem_mine()', 'eg_mem_get(text)',
    'eg_mem_invite(text)', 'eg_mem_join(text)', 'eg_mem_visit(text)', 'eg_mem_offer(text,text)', 'eg_mem_offerings(text)', 'eg_mem_report(text,text)', 'eg_forget_me()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.eg_mem_public(text) from public;
grant execute on function public.eg_mem_public(text) to anon, authenticated;

-- Depósito de fotos y sonidos: carpeta = id del recuerdo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recuerdos', 'recuerdos', false, 1500000, array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/x-m4a'])
on conflict (id) do nothing;

create policy "recuerdos: subir quien edita" on storage.objects for insert to authenticated
  with check (bucket_id = 'recuerdos' and public.eg_mem_file_write((storage.foldername(name))[1]));
create policy "recuerdos: cambiar quien edita" on storage.objects for update to authenticated
  using (bucket_id = 'recuerdos' and public.eg_mem_file_write((storage.foldername(name))[1]))
  with check (bucket_id = 'recuerdos' and public.eg_mem_file_write((storage.foldername(name))[1]));
create policy "recuerdos: leer publicados o propios" on storage.objects for select to anon, authenticated
  using (bucket_id = 'recuerdos' and public.eg_mem_file_read((storage.foldername(name))[1]));
create policy "recuerdos: borrar el dueño" on storage.objects for delete to authenticated
  using (bucket_id = 'recuerdos' and public.eg_mem_file_delete((storage.foldername(name))[1]));

-- Revisión (desde el panel de Supabase, con permisos de administración):
--   update public.eg_mem set status = 'publicado' where id = '…';   -- aprobar
--   update public.eg_mem set status = 'privado'   where id = '…';   -- devolver
--   select m.id, m.data->>'name', count(r.*) from public.eg_mem m join public.eg_mem_reports r on r.memorial = m.id group by 1, 2;
-- Limpieza sugerida (programable con pg_cron):
--   delete from public.eg_mem_offerings where created_at < now() - interval '30 days';
--   delete from public.eg_mem_visits where day < current_date - 30;
