-- Evergrove · el filtro opina (NO decide)
-- -----------------------------------------------------------------------------
-- SIN APLICAR. Solo añade: dos tablas, cuatro funciones y un disparador que cuenta aciertos.
--  * El filtro (supabase/functions/opinar) deja aquí su opinión de cada recuerdo por revisar.
--    Nada de esto publica, devuelve ni retira: eso sigue siendo de quien revisa.
--  * Solo quien está en eg_admins puede pedirla, guardarla o leerla.
--  * La opinión vale para una versión. Si el recuerdo cambia, hace falta otra.
--  * Para saber si acierta se guardan sumas (opinión, decisión, día, cuántas), sin decir de quién.
-- Para quitarlo todo:
--   drop trigger if exists eg_opinion_contar on public.eg_mem;
--   drop function if exists public.eg_opinion_contar(), public.eg_opinion_material(text), public.eg_opinion_guardar(text, timestamptz, text, jsonb), public.eg_opinion_leer(text[]), public.eg_opinion_resumen();
--   drop table if exists public.eg_mem_opiniones, public.eg_opinion_aciertos;
-- -----------------------------------------------------------------------------
create table if not exists public.eg_mem_opiniones (
  id text primary key references public.eg_mem (id) on delete cascade,
  version timestamptz not null,
  nivel text not null check (nivel in ('limpio', 'duda', 'grave')),
  motivos jsonb not null default '[]' check (jsonb_typeof(motivos) = 'array' and pg_column_size(motivos) < 4000),
  created_at timestamptz not null default now()
);
create table if not exists public.eg_opinion_aciertos (
  dia date not null default current_date,
  nivel text not null,
  decision text not null,
  n int not null default 0,
  primary key (dia, nivel, decision)
);
alter table public.eg_mem_opiniones enable row level security;
alter table public.eg_opinion_aciertos enable row level security;
revoke all on public.eg_mem_opiniones, public.eg_opinion_aciertos from public, anon, authenticated;

-- Lo que hay que mirar de un recuerdo por revisar. Si ya hay opinión de esta versión, no da nada.
create or replace function public.eg_opinion_material(p_id text)
returns table (data jsonb, version timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  return query select m.data, m.updated_at from public.eg_mem m
    where m.id = p_id and m.status = 'pendiente'
      and not exists (select 1 from public.eg_mem_opiniones o where o.id = m.id and o.version = m.updated_at);
end $$;

create or replace function public.eg_opinion_guardar(p_id text, p_version timestamptz, p_nivel text, p_motivos jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  insert into public.eg_mem_opiniones as o (id, version, nivel, motivos)
    select m.id, m.updated_at, p_nivel, coalesce(p_motivos, '[]') from public.eg_mem m
     where m.id = p_id and m.status = 'pendiente' and m.updated_at = p_version
    on conflict (id) do update set version = excluded.version, nivel = excluded.nivel, motivos = excluded.motivos, created_at = now();
  return found;
end $$;

create or replace function public.eg_opinion_leer(p_ids text[])
returns table (id text, nivel text, motivos jsonb) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  return query select o.id, o.nivel, o.motivos from public.eg_mem_opiniones o
    join public.eg_mem m on m.id = o.id and m.updated_at = o.version where o.id = any (p_ids[1:40]);
end $$;

create or replace function public.eg_opinion_resumen()
returns table (nivel text, decision text, n bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  return query select a.nivel, a.decision, sum(a.n)::bigint from public.eg_opinion_aciertos a
    where a.dia > current_date - 90 group by 1, 2;
end $$;

-- Cuando quien revisa decide, se suma si coincidió con lo que opinaba el filtro
create or replace function public.eg_opinion_contar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  -- solo decisiones de quien revisa: al cambiarlo su dueño, updated_at cambia
  if old.updated_at <> new.updated_at or not public.eg_es_admin() then return null; end if;
  select o.nivel into v from public.eg_mem_opiniones o where o.id = new.id and o.version = new.updated_at;
  if v is not null then
    insert into public.eg_opinion_aciertos as a (nivel, decision, n)
      values (v, case when new.status = 'publicado' then 'aprobado' else 'devuelto' end, 1)
      on conflict (dia, nivel, decision) do update set n = a.n + 1;
  end if;
  return null;
end $$;
drop trigger if exists eg_opinion_contar on public.eg_mem;
create trigger eg_opinion_contar after update of status on public.eg_mem
  for each row when (old.status = 'pendiente' and new.status <> 'pendiente') execute function public.eg_opinion_contar();

do $$
declare f text;
begin
  foreach f in array array['eg_opinion_material(text)', 'eg_opinion_guardar(text,timestamptz,text,jsonb)', 'eg_opinion_leer(text[])', 'eg_opinion_resumen()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.eg_opinion_contar() from public, anon, authenticated;
end $$;
