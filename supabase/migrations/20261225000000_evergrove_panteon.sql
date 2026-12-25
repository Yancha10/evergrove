-- Evergrove · el panteón, para muchísima gente
-- -----------------------------------------------------------------------------
-- Antes, para enseñar un piso había que contar todos los recuerdos anteriores: con 200.000, un piso
-- alto tardaba 4 segundos, y buscar un nombre, 2. Ahora cada recuerdo público tiene su número de
-- nicho en una lista pequeña aparte (sin fotos): cualquier piso cuesta lo mismo que el primero.
--  * El número no cambia nunca. Antes, si se retiraba uno, todos los de detrás se corrían de sitio.
--  * Si un recuerdo vuelve a revisión o se retira, su nicho se queda reservado y no se ve.
--  * Si se borra, su nicho queda libre y se borra de la lista con él.
--  * Los pisos llegan sin fotos; los retratos se piden aparte (eg_mem_retratos), solo los que se tienen cerca.
-- Solo añade una lista, su índice y funciones, y hace rápidas eg_mem_piso y eg_mem_buscar sin cambiar
-- lo que devuelven, salvo que eg_mem_piso ya no trae el retrato. No borra ni cambia ningún recuerdo.
-- -----------------------------------------------------------------------------
create table if not exists public.eg_nichos (
  nicho bigint primary key check (nicho >= 0),
  id text not null unique references public.eg_mem (id) on delete cascade,
  visible boolean not null default true,
  nombre text not null default '',
  busca text not null default '',
  especie text not null default '',
  nacio text,
  murio text,
  epitafio text,
  x double precision not null,
  z double precision not null
);
alter table public.eg_nichos enable row level security;
revoke all on public.eg_nichos from public, anon, authenticated;
create index if not exists eg_nichos_nombre on public.eg_nichos (busca, nicho) where visible;
create index if not exists eg_nichos_empieza on public.eg_nichos (busca text_pattern_ops) where visible;
create index if not exists eg_nichos_contiene on public.eg_nichos using gin (busca extensions.gin_trgm_ops) where visible;
create index if not exists eg_nichos_especie on public.eg_nichos (especie, nicho) where visible;

-- Se mantiene sola cada vez que un recuerdo cambia o se aprueba
create or replace function public.eg_nichos_al_dia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'publicado' then
    update public.eg_nichos n set visible = false where n.id = new.id and n.visible;
    return null;
  end if;
  update public.eg_nichos n set visible = true, nombre = left(coalesce(new.data->>'name', ''), 60), busca = left(public.eg_norm(btrim(new.data->>'name')), 60),
         especie = left(coalesce(new.data->>'species', ''), 40), nacio = left(new.data->>'born', 10), murio = left(new.data->>'died', 10),
         epitafio = left(new.data->>'epitaph', 160), x = new.x, z = new.z
   where n.id = new.id;
  if not found then
    perform pg_advisory_xact_lock(hashtext('eg_nichos'));
    insert into public.eg_nichos (nicho, id, nombre, busca, especie, nacio, murio, epitafio, x, z)
    select coalesce(max(n.nicho) + 1, 0), new.id, left(coalesce(new.data->>'name', ''), 60), left(public.eg_norm(btrim(new.data->>'name')), 60),
           left(coalesce(new.data->>'species', ''), 40), left(new.data->>'born', 10), left(new.data->>'died', 10), left(new.data->>'epitaph', 160), new.x, new.z
      from public.eg_nichos n;
  end if;
  return null;
end $$;
revoke all on function public.eg_nichos_al_dia() from public, anon, authenticated;
drop trigger if exists eg_nichos_al_dia on public.eg_mem;
create trigger eg_nichos_al_dia after insert or update of status, data, x, z on public.eg_mem
  for each row execute function public.eg_nichos_al_dia();

-- Los que ya estuvieran publicados, por orden de llegada
insert into public.eg_nichos (nicho, id, nombre, busca, especie, nacio, murio, epitafio, x, z)
select coalesce((select max(nicho) + 1 from public.eg_nichos), 0) + row_number() over (order by m.created_at, m.id) - 1, m.id,
       left(coalesce(m.data->>'name', ''), 60), left(public.eg_norm(btrim(m.data->>'name')), 60), left(coalesce(m.data->>'species', ''), 40),
       left(m.data->>'born', 10), left(m.data->>'died', 10), left(m.data->>'epitaph', 160), m.x, m.z
  from public.eg_mem m where m.status = 'publicado' and not exists (select 1 from public.eg_nichos n where n.id = m.id);

-- Un tramo de nichos seguidos. Cuántos hay en cada piso lo decide el juego, no la base de datos.
create or replace function public.eg_nicho_tramo(p_desde bigint, p_cuantos int)
returns table (nicho bigint, id text, name text, species text, born text, died text, epitaph text, x double precision, z double precision)
language sql stable security definer set search_path = '' as $$
  select n.nicho, n.id, n.nombre, n.especie, n.nacio, n.murio, n.epitafio, n.x, n.z
    from public.eg_nichos n, (select greatest(coalesce(p_desde, 0), 0) as a, least(greatest(coalesce(p_cuantos, 40), 1), 600) as c) k
   where n.nicho >= k.a and n.nicho < k.a + k.c and n.visible
   order by n.nicho;
$$;

-- Primero los que se llaman igual, luego los que empiezan igual y, si faltan, los que lo contienen
create or replace function public.eg_nicho_buscar(p_texto text, p_especies text[] default null, p_salto int default 0)
returns table (id text, name text, species text, born text, died text, epitaph text, x double precision, z double precision, nicho int)
language plpgsql stable security definer set search_path = '' as $$
declare
  t text := public.eg_norm(left(btrim(coalesce(p_texto, '')), 40));
  l text := replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_');
  salto int := least(greatest(coalesce(p_salto, 0), 0), 3000);
  esp text[] := p_especies[1:12];
  van int := 0;
  n int;
begin
  if t = '' then
    return query select a.id, a.nombre, a.especie, a.nacio, a.murio, a.epitafio, a.x, a.z, a.nicho::int
      from public.eg_nichos a where a.visible and (esp is null or a.especie = any (esp)) order by a.nicho limit 30 offset salto;
    return;
  end if;
  return query select a.id, a.nombre, a.especie, a.nacio, a.murio, a.epitafio, a.x, a.z, a.nicho::int
    from public.eg_nichos a where a.visible and a.busca = t and (esp is null or a.especie = any (esp)) order by a.nicho limit 30 offset salto;
  get diagnostics van = row_count;
  if van >= 30 or salto > 0 then return; end if;
  return query execute 'select a.id, a.nombre, a.especie, a.nacio, a.murio, a.epitafio, a.x, a.z, a.nicho::int
    from public.eg_nichos a where a.visible and a.busca like ' || quote_literal(l || '%') || ' and a.busca <> $1 and ($2 is null or a.especie = any ($2)) limit $3' using t, esp, 30 - van;
  get diagnostics n = row_count;
  van := van + n;
  if van >= 30 or length(t) < 3 then return; end if;
  return query execute 'select a.id, a.nombre, a.especie, a.nacio, a.murio, a.epitafio, a.x, a.z, a.nicho::int
    from public.eg_nichos a where a.visible and a.busca like ' || quote_literal('%' || l || '%') || ' and a.busca not like ' || quote_literal(l || '%') || ' and ($1 is null or a.especie = any ($1)) limit $2' using esp, 30 - van;
end $$;

-- Las de antes, para quien tenga la página abierta desde ayer: mismos datos, por el camino rápido
create or replace function public.eg_mem_piso(p_piso int)
returns table (id text, name text, species text, born text, died text, epitaph text, thumb text, x double precision, z double precision)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.species, p.born, p.died, p.epitaph, null::text, p.x, p.z
    from public.eg_nicho_tramo((least(greatest(coalesce(p_piso, 1), 1), 1000000) - 1)::bigint * 40, 40) p;
$$;
create or replace function public.eg_mem_buscar(p_texto text, p_especies text[] default null, p_salto int default 0)
returns table (id text, name text, species text, born text, died text, epitaph text, x double precision, z double precision)
language sql stable security definer set search_path = '' as $$
  select b.id, b.name, b.species, b.born, b.died, b.epitaph, b.x, b.z from public.eg_nicho_buscar(p_texto, p_especies, p_salto) b;
$$;
do $$ declare f text; begin
  foreach f in array array['eg_nicho_tramo(bigint,int)', 'eg_nicho_buscar(text,text[],int)', 'eg_mem_piso(int)', 'eg_mem_buscar(text,text[],int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
