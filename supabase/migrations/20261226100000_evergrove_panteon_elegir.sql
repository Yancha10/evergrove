-- Evergrove · elegir hueco en el panteón
-- -----------------------------------------------------------------------------
-- Un recuerdo puede descansar SOLO en el panteón: tiene su nicho y ningún sitio en el mapa.
-- Así el exterior no se llena por mucha gente que venga.
--  * «Sin sitio en el mapa» es x y z vacíos (null). Los que tienen sitio no cambian en nada.
--  * El nicho se guarda desde el primer momento, también mientras está en revisión o es privado.
--    De los que aún no se ven solo se sabe que ese hueco está cogido, no de quién es.
--  * El hueco pedido, si está libre; si no, el libre más cercano. Una vez dado, no se mueve.
--  * Los pisos se abren a medida que hacen falta (siempre hay al menos la mitad libre), para que
--    nadie pueda estrenar el piso 4.000 y dejar un edificio vacío en medio.
--  * Los que tienen tumba fuera siguen teniendo además su nicho al publicarse: ocupa el primer hueco libre.
-- No borra ni cambia ningún recuerdo.
-- -----------------------------------------------------------------------------
alter table public.eg_mem alter column x drop not null, alter column z drop not null;
alter table public.eg_nichos alter column x drop not null, alter column z drop not null;

-- Cuántos nichos hay abiertos: tres pisos de 588 y uno más por cada medio piso ocupado
create or replace function public.eg_nicho_abiertos()
returns bigint language sql stable security definer set search_path = '' as $$
  select 588 * (3 + (select count(*) from public.eg_nichos) / 294);
$$;

-- El hueco pedido o el libre más cercano; sin pedir ninguno, el primero libre
create or replace function public.eg_nicho_hueco(p_quiero bigint)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare
  tope bigint := public.eg_nicho_abiertos();
  q bigint := least(greatest(p_quiero, 0), tope - 1);
  r bigint;
begin
  if q is not null then
    if not exists (select 1 from public.eg_nichos n where n.nicho = q) then return q; end if;
    select c into r from generate_series(greatest(0, q - 600), least(tope - 1, q + 600)) c
     where not exists (select 1 from public.eg_nichos n where n.nicho = c) order by abs(c - q), c limit 1;
    if r is not null then return r; end if;
  end if;
  if not exists (select 1 from public.eg_nichos n where n.nicho = 0) then return 0; end if;
  select n.nicho + 1 into r from public.eg_nichos n
   where not exists (select 1 from public.eg_nichos s where s.nicho = n.nicho + 1) order by n.nicho limit 1;
  return r;
end $$;

-- Igual que antes, pero el nicho nuevo es el primero libre y no el último más uno
create or replace function public.eg_nichos_al_dia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'publicado' then
    update public.eg_nichos n set visible = false where n.id = new.id and n.visible;
    return null;
  end if;
  if not exists (select 1 from public.eg_nichos n where n.id = new.id) then
    perform pg_advisory_xact_lock(hashtext('eg_nichos'));
    insert into public.eg_nichos (nicho, id, visible) values (public.eg_nicho_hueco(null), new.id, false) on conflict do nothing;
  end if;
  update public.eg_nichos n set visible = true, nombre = left(coalesce(new.data->>'name', ''), 60), busca = left(public.eg_norm(btrim(new.data->>'name')), 60),
         especie = left(coalesce(new.data->>'species', ''), 40), nacio = left(new.data->>'born', 10), murio = left(new.data->>'died', 10),
         epitafio = left(new.data->>'epitaph', 160), x = new.x, z = new.z
   where n.id = new.id;
  return null;
end $$;

-- Quien descansa en el panteón no vuelve a ocupar sitio fuera (tampoco desde una página antigua)
create or replace function public.eg_mem_se_queda()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.x is null and (new.x is not null or new.z is not null) then raise exception 'en_panteon'; end if;
  return new;
end $$;
drop trigger if exists eg_mem_se_queda on public.eg_mem;
create trigger eg_mem_se_queda before update of x, z on public.eg_mem for each row execute function public.eg_mem_se_queda();

-- Guardar un recuerdo en el panteón: los mismos topes y comprobaciones que eg_mem_save.
-- Si tenía tumba fuera, la deja libre y se queda en su nicho.
create or replace function public.eg_mem_save_panteon(p_id text, p_data jsonb, p_nicho bigint, p_public boolean)
returns table (id text, status text, nicho bigint) language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  st text := case when p_public then 'pendiente' else 'privado' end;
  l public.eg_mem_limits;
  red text;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{6,40}$' then raise exception 'no_valido'; end if;
  if p_data is null or pg_column_size(p_data) >= 200000 then raise exception 'demasiado_grande'; end if;
  if not public.eg_mem_datos_ok(p_id, p_data) then raise exception 'no_valido'; end if;
  select * into l from public.eg_mem_limits where uno;
  if exists (select 1 from public.eg_mem m where m.id = p_id) then
    if not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
    if public.eg_mem_cuenta('c:' || me) > l.cambios_dia then raise exception 'despacio'; end if;
  else
    if l.pausado then raise exception 'tope_pausado'; end if;
    if public.eg_mem_cuenta('u:' || me) > l.por_dia then raise exception 'tope_dia'; end if;
    if (select count(*) from public.eg_mem m where m.owner = me) >= l.total then raise exception 'tope_total'; end if;
    red := public.eg_red();
    if red is not null and public.eg_mem_cuenta('r:' || red) > l.por_red_dia then raise exception 'tope_red'; end if;
    if public.eg_mem_cuenta('todos') > l.global_dia then raise exception 'tope_global'; end if;
    insert into public.eg_mem (id, owner, data, x, z, yaw, status) values (p_id, me, p_data, null, null, 0, st);
  end if;
  if not exists (select 1 from public.eg_nichos n where n.id = p_id) then
    -- De uno en uno: dos familias a la vez no pueden quedarse el mismo hueco
    perform pg_advisory_xact_lock(hashtext('eg_nichos'));
    insert into public.eg_nichos (nicho, id, visible) values (public.eg_nicho_hueco(p_nicho), p_id, false) on conflict do nothing;
  end if;
  update public.eg_mem m set data = p_data, x = null, z = null, yaw = 0,
    status = case when m.status = 'retirado' then 'retirado'
                  when m.status = 'publicado' and p_public and (m.data - 'jardin') = (p_data - 'jardin') then 'publicado' else st end,
    nota = case when p_public then null else m.nota end, updated_at = clock_timestamp()
    where m.id = p_id;
  return query select m.id, m.status, n.nicho from public.eg_mem m join public.eg_nichos n on n.id = m.id where m.id = p_id;
end $$;

-- Dónde está cada uno de los míos
create or replace function public.eg_mis_nichos()
returns table (id text, nicho bigint) language sql stable security definer set search_path = '' as $$
  select n.id, n.nicho from public.eg_nichos n join public.eg_mem m on m.id = n.id
   where m.x is null and (m.owner = auth.uid() or exists (select 1 from public.eg_mem_family f where f.memorial = m.id and f.member = auth.uid()));
$$;
-- El de un recuerdo público (o mío)
create or replace function public.eg_nicho_de(p_id text)
returns bigint language sql stable security definer set search_path = '' as $$
  select n.nicho from public.eg_nichos n where n.id = p_id and (n.visible or public.eg_mem_can_edit(p_id, auth.uid()));
$$;
-- El hueco que tocaría pidiendo este, y cuántos hay abiertos
create or replace function public.eg_nicho_libre(p_quiero bigint default null)
returns table (nicho bigint, abiertos bigint) language sql stable security definer set search_path = '' as $$
  select public.eg_nicho_hueco(p_quiero), public.eg_nicho_abiertos();
$$;
-- Huecos de un piso que ya tienen dueño y aún no se ven. Solo el número: nada de quién es.
create or replace function public.eg_nicho_reservados(p_desde bigint, p_cuantos int)
returns setof bigint language sql stable security definer set search_path = '' as $$
  select n.nicho from public.eg_nichos n, (select greatest(coalesce(p_desde, 0), 0) as a, least(greatest(coalesce(p_cuantos, 40), 1), 600) as c) k
   where n.nicho >= k.a and n.nicho < k.a + k.c and not n.visible order by 1;
$$;

revoke all on function public.eg_nicho_abiertos(), public.eg_nicho_hueco(bigint), public.eg_mem_se_queda() from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['eg_mem_save_panteon(text,jsonb,bigint,boolean)', 'eg_mis_nichos()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['eg_nicho_de(text)', 'eg_nicho_libre(bigint)', 'eg_nicho_reservados(bigint,int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
