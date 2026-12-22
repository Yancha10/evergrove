-- Evergrove · su jardín
-- Solo añade: no borra ni cambia datos. Se puede ejecutar más de una vez.
--  1. Comprueba que el jardín solo lleva claves conocidas y números (nada de texto libre ni imágenes).
--  2. Decorar el jardín de un recuerdo público no lo manda otra vez a revisión, porque ahí no cabe
--     nada que revisar. Cualquier otro cambio (nombre, textos, fotos…) sigue pasando por revisión.
-- Las dos últimas funciones son las que ya había, con una línea cambiada en cada una.

create or replace function public.eg_jardin_ok(j jsonb)
returns boolean language sql immutable security definer set search_path = '' as $$
  select case
    when j is null or j = 'null'::jsonb then true
    when jsonb_typeof(j) <> 'object' or jsonb_typeof(j->'o') is distinct from 'array' then false
    else coalesce(
      not exists (select 1 from jsonb_object_keys(j) k where k not in ('v', 'p', 'l', 'g', 'h', 'o'))
      and j->>'p' in ('bosque', 'playa', 'nieve', 'casa')
      and j->>'l' in ('dia', 'tarde', 'noche')
      and j->'v' = '1'::jsonb
      and j->'g' in ('0'::jsonb, '1'::jsonb)
      and j->'h' in ('0'::jsonb, '1'::jsonb)
      and jsonb_array_length(j->'o') <= 80
      and not exists (
        select 1 from jsonb_array_elements(j->'o') o
         where (o::text ~ '^\["[a-z0-9]{2,8}", "[a-z]{2,12}", -?[0-9]{1,3}, -?[0-9]{1,3}, [0-9]{1,2}(, [0-9]{1,2})?\]$') is not true
      ), false)
  end;
$$;

create or replace function public.eg_mem_datos_ok(p_id text, d jsonb)
returns boolean language sql immutable security definer set search_path = '' as $$
  select coalesce(
    jsonb_typeof(d) = 'object'
    and length(coalesce(d->>'name', '')) <= 60
    and length(coalesce(d->>'epitaph', '')) <= 1000
    and length(coalesce(d->>'story', '')) <= 20000
    and (d->>'thumb' is null or d->>'thumb' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')
    and jsonb_typeof(coalesce(nullif(d->'photos', 'null'), '[]')) = 'array'
    and jsonb_typeof(coalesce(nullif(d->'moments', 'null'), '[]')) = 'array'
    and public.eg_jardin_ok(d->'jardin')
    and not exists (
      select 1 from (
        select d->>'image' as f union all select d->>'sound'
        union all select x #>> '{}' from jsonb_array_elements(case when jsonb_typeof(d->'photos') = 'array' then d->'photos' else '[]' end) x
        union all select x->>'photo' from jsonb_array_elements(case when jsonb_typeof(d->'moments') = 'array' then d->'moments' else '[]' end) x
      ) t where t.f is not null and t.f !~ ('^' || p_id || '/[a-z0-9]{8,64}\.[a-z0-9]{1,8}$')
    ), false);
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
                    when m.status = 'publicado' and p_public and (m.data - 'jardin') = (p_data - 'jardin') then 'publicado' else st end,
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

revoke all on function public.eg_jardin_ok(jsonb), public.eg_mem_datos_ok(text, jsonb) from public, anon, authenticated;
