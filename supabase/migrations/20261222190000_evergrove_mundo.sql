-- Evergrove · los recuerdos públicos se ven en el mundo de todos
-- -----------------------------------------------------------------------------
--  * Cerca: los recuerdos aprobados alrededor de un punto (sin fotos ni historia, para que pese poco).
--  * Retratos pequeños, de cuarenta en cuarenta como mucho.
--  * Buscar por nombre y especie, sin mirar tildes ni mayúsculas.
--  * Pisos del panteón: cuarenta por piso, por orden de llegada.
--  * Cada sitio es de una sola familia: no se guarda un recuerdo a menos de 3,5 m de otro.
-- Solo salen los que ha aprobado la revisión. De los demás no se dice nada, salvo que un sitio está ocupado.
-- Solo añade funciones e índices y actualiza eg_mem_save. No borra ni cambia ningún recuerdo.
-- -----------------------------------------------------------------------------
create extension if not exists pg_trgm with schema extensions;

create or replace function public.eg_norm(t text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select translate(lower(coalesce(t, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
$$;

create index if not exists eg_mem_sitio on public.eg_mem (x, z);
create index if not exists eg_mem_publico_sitio on public.eg_mem (x, z) where status = 'publicado';
create index if not exists eg_mem_publico_orden on public.eg_mem (created_at, id) where status = 'publicado';
create index if not exists eg_mem_publico_nombre on public.eg_mem using gin (public.eg_norm(data->>'name') extensions.gin_trgm_ops) where status = 'publicado';

-- Lo justo para dibujar la lápida: ni fotos, ni sonido, ni historia
create or replace function public.eg_mem_ligero(d jsonb)
returns jsonb language sql immutable security definer set search_path = '' as $$
  select d - array['photos', 'moments', 'sound', 'story', 'image', 'thumb', 'offerings', 'role', 'id', 'incompleto'];
$$;

create or replace function public.eg_mem_cerca(p_x double precision, p_z double precision, p_radio double precision default 160)
returns table (id text, data jsonb, x double precision, z double precision, yaw double precision, version timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, public.eg_mem_ligero(m.data), m.x, m.z, m.yaw, m.updated_at
    from public.eg_mem m, (select least(greatest(p_radio, 1), 400) as r) k
   where m.status = 'publicado'
     and m.x between p_x - k.r and p_x + k.r and m.z between p_z - k.r and p_z + k.r
   order by (m.x - p_x) * (m.x - p_x) + (m.z - p_z) * (m.z - p_z)
   limit 60;
$$;

create or replace function public.eg_mem_retratos(p_ids text[])
returns table (id text, thumb text) language sql stable security definer set search_path = '' as $$
  select m.id, m.data->>'thumb' from public.eg_mem m where m.status = 'publicado' and m.id = any (p_ids[1:40]);
$$;

create or replace function public.eg_mem_buscar(p_texto text, p_especies text[] default null, p_salto int default 0)
returns table (id text, name text, species text, born text, died text, epitaph text, x double precision, z double precision)
language sql stable security definer set search_path = '' as $$
  select m.id, m.data->>'name', m.data->>'species', m.data->>'born', m.data->>'died', left(m.data->>'epitaph', 160), m.x, m.z
    from public.eg_mem m,
         (select replace(replace(replace(public.eg_norm(left(btrim(coalesce(p_texto, '')), 40)), '\', '\\'), '%', '\%'), '_', '\_') as t) q
   where m.status = 'publicado'
     and (q.t = '' or public.eg_norm(m.data->>'name') like '%' || q.t || '%')
     and (p_especies is null or m.data->>'species' = any (p_especies[1:12]))
   order by (public.eg_norm(m.data->>'name') = q.t) desc, m.created_at, m.id
   limit 30 offset least(greatest(coalesce(p_salto, 0), 0), 3000);
$$;

create or replace function public.eg_mem_piso(p_piso int)
returns table (id text, name text, species text, born text, died text, epitaph text, thumb text, x double precision, z double precision)
language sql stable security definer set search_path = '' as $$
  select m.id, m.data->>'name', m.data->>'species', m.data->>'born', m.data->>'died', left(m.data->>'epitaph', 160), m.data->>'thumb', m.x, m.z
    from public.eg_mem m where m.status = 'publicado'
   order by m.created_at, m.id
   limit 40 offset (least(greatest(coalesce(p_piso, 1), 1), 5000) - 1) * 40;
$$;

create or replace function public.eg_mem_sitio_libre(p_id text, p_x double precision, p_z double precision)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.eg_mem m
     where m.x between p_x - 3.5 and p_x + 3.5 and m.z between p_z - 3.5 and p_z + 3.5
       and (m.x - p_x) * (m.x - p_x) + (m.z - p_z) * (m.z - p_z) < 3.5 * 3.5
       and m.id is distinct from p_id);
$$;

-- De una lista de sitios posibles, cuáles están libres
create or replace function public.eg_mem_libres(p_id text, p_x double precision[], p_z double precision[])
returns boolean[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(public.eg_mem_sitio_libre(p_id, a.x, a.z) order by a.n), '{}')
    from unnest(p_x[1:40], p_z[1:40]) with ordinality as a (x, z, n);
$$;

create or replace function public.eg_mem_save(p_id text, p_data jsonb, p_x double precision, p_z double precision, p_yaw double precision, p_public boolean)
returns table (id text, status text) language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  st text := case when p_public then 'pendiente' else 'privado' end;
  l public.eg_mem_limits;
  red text;
  ax double precision;
  az double precision;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{6,40}$' then raise exception 'no_valido'; end if;
  if pg_column_size(p_data) >= 200000 then raise exception 'demasiado_grande'; end if;
  if not public.eg_mem_datos_ok(p_id, p_data) then raise exception 'no_valido'; end if;
  if (abs(p_x) < 20000 and abs(p_z) < 20000 and abs(p_yaw) < 100) is not true then raise exception 'no_valido'; end if;
  select * into l from public.eg_mem_limits where uno;
  select m.x, m.z into ax, az from public.eg_mem m where m.id = p_id;
  if found then
    if not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
    if public.eg_mem_cuenta('c:' || me) > l.cambios_dia then raise exception 'despacio'; end if;
    if abs(ax - p_x) > 0.05 or abs(az - p_z) > 0.05 then
      perform pg_advisory_xact_lock(hashtext('eg_mem_sitio'));
      if not public.eg_mem_sitio_libre(p_id, p_x, p_z) then raise exception 'sitio_ocupado'; end if;
    end if;
    update public.eg_mem m set data = p_data, x = p_x, z = p_z, yaw = p_yaw,
      status = case when m.status = 'retirado' then 'retirado'
                    when m.status = 'publicado' and p_public and m.data = p_data then 'publicado' else st end,
      nota = case when p_public then null else m.nota end, updated_at = clock_timestamp()
      where m.id = p_id;
    return query select m.id, m.status from public.eg_mem m where m.id = p_id;
  else
    if l.pausado then raise exception 'tope_pausado'; end if;
    if public.eg_mem_cuenta('u:' || me) > l.por_dia then raise exception 'tope_dia'; end if;
    if (select count(*) from public.eg_mem m where m.owner = me) >= l.total then raise exception 'tope_total'; end if;
    red := public.eg_red();
    if red is not null and public.eg_mem_cuenta('r:' || red) > l.por_red_dia then raise exception 'tope_red'; end if;
    if public.eg_mem_cuenta('todos') > l.global_dia then raise exception 'tope_global'; end if;
    -- De uno en uno: dos personas a la vez no pueden quedarse el mismo sitio
    perform pg_advisory_xact_lock(hashtext('eg_mem_sitio'));
    if not public.eg_mem_sitio_libre(p_id, p_x, p_z) then raise exception 'sitio_ocupado'; end if;
    return query insert into public.eg_mem as m (id, owner, data, x, z, yaw, status)
      values (p_id, me, p_data, p_x, p_z, p_yaw, st) returning m.id, m.status;
  end if;
end $$;

revoke all on function public.eg_mem_ligero(jsonb), public.eg_mem_sitio_libre(text, double precision, double precision) from public, anon, authenticated;
revoke all on function public.eg_mem_libres(text, double precision[], double precision[]) from public, anon;
grant execute on function public.eg_mem_libres(text, double precision[], double precision[]) to authenticated;
do $$ declare f text; begin
  foreach f in array array['eg_mem_cerca(double precision,double precision,double precision)', 'eg_mem_retratos(text[])', 'eg_mem_buscar(text,text[],int)', 'eg_mem_piso(int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
