-- Evergrove · seguridad, revisión y llave de recuperación
-- -----------------------------------------------------------------------------
--  * Revisión desde el móvil: solo quien esté en eg_admins. Para entrar, el móvil enseña un
--    código y el dueño del proyecto lo autoriza desde Supabase (no hay contraseñas):
--      insert into public.eg_admins (id) select id from public.eg_admin_solicitudes where codigo = 'XXXXXXXX';
--    Los recuerdos privados no los ve ni quien revisa.
--  * Llave de recuperación: 16 letras que devuelven los recuerdos en otro dispositivo. Aquí solo
--    se guarda su huella.
--  * Avisos: para retirar un recuerdo hacen falta tres conexiones distintas, no tres pestañas.
--  * Códigos hechos con azar de verdad y con un número de intentos al día.
--  * Al guardar se comprueba qué se guarda: fotos y sonidos solo de su propia carpeta.
--  * Limpieza diaria de lo que caduca.
-- -----------------------------------------------------------------------------
create table if not exists public.eg_admins (
  id uuid primary key references auth.users (id) on delete cascade,
  desde timestamptz not null default now()
);
create table if not exists public.eg_admin_solicitudes (
  id uuid primary key references auth.users (id) on delete cascade,
  codigo text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.eg_mem_llaves (
  owner uuid primary key references auth.users (id) on delete cascade,
  huella text not null unique,
  created_at timestamptz not null default now()
);
alter table public.eg_admins enable row level security;
alter table public.eg_admin_solicitudes enable row level security;
alter table public.eg_mem_llaves enable row level security;
revoke all on public.eg_admins, public.eg_admin_solicitudes, public.eg_mem_llaves from public, anon, authenticated;

alter table public.eg_mem add column if not exists nota text;
alter table public.eg_mem_reports add column if not exists red text;

-- ---------- ayudas internas ----------
create or replace function public.eg_azar(p_n int)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(p_n * 2); c text := '';
begin
  for i in 0..p_n - 1 loop c := c || substr(abc, 1 + ((get_byte(b, i * 2) * 256 + get_byte(b, i * 2 + 1)) % 31), 1); end loop;
  return c;
end $$;

-- huella de la conexión: cambia cada día y no se puede deshacer
create or replace function public.eg_red()
returns text language plpgsql stable security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; ip text;
begin
  ip := coalesce(h->>'cf-connecting-ip', btrim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)));
  if coalesce(ip, '') = '' then return null; end if;
  return encode(sha256(convert_to(ip || current_date || (select l.sal from public.eg_mem_limits l), 'UTF8')), 'hex');
end $$;

create or replace function public.eg_es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_admins a where a.id = auth.uid());
$$;

-- ¿Los datos son los de un recuerdo? Archivos solo de su carpeta y miniatura incrustada.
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
    and not exists (
      select 1 from (
        select d->>'image' as f union all select d->>'sound'
        union all select x #>> '{}' from jsonb_array_elements(case when jsonb_typeof(d->'photos') = 'array' then d->'photos' else '[]' end) x
        union all select x->>'photo' from jsonb_array_elements(case when jsonb_typeof(d->'moments') = 'array' then d->'moments' else '[]' end) x
      ) t where t.f is not null and t.f !~ ('^' || p_id || '/[a-z0-9]{8,64}\.[a-z0-9]{1,8}$')
    ), false);
$$;
revoke all on function public.eg_azar(int), public.eg_red(), public.eg_mem_datos_ok(text, jsonb) from public, anon, authenticated;

-- ---------- guardar ----------
create or replace function public.eg_mem_save(p_id text, p_data jsonb, p_x double precision, p_z double precision, p_yaw double precision, p_public boolean)
returns table (id text, status text) language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  st text := case when p_public then 'pendiente' else 'privado' end;
  l public.eg_mem_limits;
  red text;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{6,40}$' then raise exception 'no_valido'; end if;
  if pg_column_size(p_data) >= 200000 then raise exception 'demasiado_grande'; end if;
  if not public.eg_mem_datos_ok(p_id, p_data) then raise exception 'no_valido'; end if;
  if not (abs(p_x) < 20000 and abs(p_z) < 20000 and abs(p_yaw) < 100) then raise exception 'no_valido'; end if;
  select * into l from public.eg_mem_limits where uno;
  if exists (select 1 from public.eg_mem m where m.id = p_id) then
    if not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
    if public.eg_mem_cuenta('c:' || me) > l.cambios_dia then raise exception 'despacio'; end if;
    -- si no cambia nada, un recuerdo publicado no vuelve a la cola de revisión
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
    return query insert into public.eg_mem as m (id, owner, data, x, z, yaw, status)
      values (p_id, me, p_data, p_x, p_z, p_yaw, st) returning m.id, m.status;
  end if;
end $$;

-- ---------- avisos: tres conexiones distintas ----------
create or replace function public.eg_mem_report(p_id text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r text := public.eg_red();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_mem_cuenta('a:' || me) > 10 then raise exception 'despacio'; end if;
  if r is not null and public.eg_mem_cuenta('ar:' || r) > 20 then raise exception 'despacio'; end if;
  if not exists (select 1 from public.eg_mem m where m.id = p_id and m.status = 'publicado') then return; end if;
  insert into public.eg_mem_reports (memorial, reporter, reason, red) values (p_id, me, left(coalesce(p_reason, ''), 300), r) on conflict do nothing;
  if (select count(distinct coalesce(x.red, 'sin')) from public.eg_mem_reports x where x.memorial = p_id) >= 3 then
    update public.eg_mem m set status = 'retirado', nota = 'Ha recibido varios avisos y se está revisando.' where m.id = p_id and m.status = 'publicado';
  end if;
end $$;

-- ---------- familia: código con azar de verdad e intentos contados ----------
create or replace function public.eg_mem_invite(p_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c text := public.eg_azar(8);
begin
  if not exists (select 1 from public.eg_mem m where m.id = p_id and m.owner = me) then raise exception 'no_permitido'; end if;
  if public.eg_mem_cuenta('i:' || me) > 30 then raise exception 'despacio'; end if;
  delete from public.eg_mem_invites i where i.memorial = p_id; -- el código anterior deja de valer
  insert into public.eg_mem_invites (code, memorial) values (c, p_id);
  return c;
end $$;

-- Devuelve nulo si el código no vale (un error desharía la cuenta de intentos)
create or replace function public.eg_mem_join(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mid text; r text := public.eg_red();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_mem_cuenta('j:' || me) > 15 or (r is not null and public.eg_mem_cuenta('jr:' || r) > 40) then return null; end if;
  select i.memorial into mid from public.eg_mem_invites i where i.code = upper(btrim(p_code)) and i.expires_at > now();
  if mid is null then return null; end if;
  if (select count(*) from public.eg_mem_family f where f.memorial = mid) >= 30 then return null; end if;
  insert into public.eg_mem_family (memorial, member) values (mid, me) on conflict do nothing;
  return mid;
end $$;

-- ---------- llave de recuperación ----------
create or replace function public.eg_llave_crear()
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); k text := public.eg_azar(16);
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_mem_cuenta('k:' || me) > 10 then raise exception 'despacio'; end if;
  insert into public.eg_mem_llaves (owner, huella) values (me, encode(sha256(convert_to(k, 'UTF8')), 'hex'))
    on conflict (owner) do update set huella = excluded.huella, created_at = now();
  return substr(k, 1, 4) || '-' || substr(k, 5, 4) || '-' || substr(k, 9, 4) || '-' || substr(k, 13, 4);
end $$;

create or replace function public.eg_llave_hay()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_mem_llaves k where k.owner = auth.uid());
$$;

-- Pasa los recuerdos del dispositivo perdido a este. Devuelve cuántos, o -1 si la llave no vale.
create or replace function public.eg_llave_usar(p_llave text)
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r text := public.eg_red(); h text; old uuid; n int;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_mem_cuenta('l:' || me) > 10 or (r is not null and public.eg_mem_cuenta('lr:' || r) > 20) then return -1; end if;
  h := encode(sha256(convert_to(regexp_replace(upper(coalesce(p_llave, '')), '[^A-Z0-9]', '', 'g'), 'UTF8')), 'hex');
  select k.owner into old from public.eg_mem_llaves k where k.huella = h for update;
  if old is null then return -1; end if;
  if old = me then return 0; end if;
  update public.eg_mem m set owner = me where m.owner = old;
  get diagnostics n = row_count;
  insert into public.eg_mem_family (memorial, member) select f.memorial, me from public.eg_mem_family f where f.member = old on conflict do nothing;
  delete from public.eg_mem_family f where f.member = old;
  delete from public.eg_mem_family f using public.eg_mem m where m.id = f.memorial and m.owner = me and f.member = me;
  delete from public.eg_mem_llaves k where k.owner in (old, me);
  insert into public.eg_mem_llaves (owner, huella) values (me, h); -- la misma llave sigue sirviendo
  return n;
end $$;

-- ---------- revisión ----------
create or replace function public.eg_admin_entrar()
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r text := public.eg_red(); c text;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_es_admin() then return 'admin'; end if;
  select s.codigo into c from public.eg_admin_solicitudes s where s.id = me;
  if c is not null then return c; end if;
  if r is not null and public.eg_mem_cuenta('s:' || r) > 5 then raise exception 'despacio'; end if;
  insert into public.eg_admin_solicitudes (id, codigo) values (me, public.eg_azar(8)) returning codigo into c;
  return c;
end $$;

create or replace function public.eg_admin_resumen()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  return jsonb_build_object(
    'pendientes', (select count(*) from public.eg_mem where status = 'pendiente'),
    'avisos', (select count(distinct r.memorial) from public.eg_mem_reports r join public.eg_mem m on m.id = r.memorial where m.status in ('publicado', 'retirado')),
    'publicados', (select count(*) from public.eg_mem where status = 'publicado'),
    'total', (select count(*) from public.eg_mem),
    'hoy', coalesce((select q.n from public.eg_mem_quota q where q.dia = current_date and q.clave = 'todos'), 0),
    'mb', (select round(coalesce(sum((o.metadata->>'size')::bigint), 0) / 1048576.0, 1) from storage.objects o where o.bucket_id = 'recuerdos'),
    'limites', (select to_jsonb(l) - 'sal' - 'uno' from public.eg_mem_limits l));
end $$;

create or replace function public.eg_admin_lista(p_que text)
returns table (id text, data jsonb, status text, nota text, created_at timestamptz, updated_at timestamptz, avisos jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  return query
  select m.id, m.data, m.status, m.nota, m.created_at, m.updated_at,
         coalesce((select jsonb_agg(r.reason order by r.created_at) from public.eg_mem_reports r where r.memorial = m.id), '[]'::jsonb)
    from public.eg_mem m
   where case p_que
           when 'pendientes' then m.status = 'pendiente'
           when 'avisos' then m.status in ('publicado', 'retirado') and exists (select 1 from public.eg_mem_reports r where r.memorial = m.id)
           when 'publicados' then m.status = 'publicado'
           when 'retirados' then m.status = 'retirado'
           else false end
   order by case when p_que = 'publicados' then null else m.updated_at end asc nulls last, m.updated_at desc
   limit 40;
end $$;

-- p_visto: la versión que se ha mirado. Si alguien la cambia mientras tanto, no se aprueba a ciegas.
create or replace function public.eg_admin_decidir(p_id text, p_status text, p_nota text, p_visto timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  if p_status not in ('publicado', 'privado', 'retirado') then raise exception 'no_valido'; end if;
  update public.eg_mem m set status = p_status, nota = nullif(left(btrim(coalesce(p_nota, '')), 200), '')
   where m.id = p_id and m.status <> 'privado' and m.updated_at = p_visto;
  get diagnostics n = row_count;
  if n = 1 and p_status = 'publicado' then delete from public.eg_mem_reports r where r.memorial = p_id; end if;
  return n = 1;
end $$;

create or replace function public.eg_admin_ajustes(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.eg_es_admin() then raise exception 'no_permitido'; end if;
  update public.eg_mem_limits l set
    total = least(200, greatest(1, coalesce((p->>'total')::int, l.total))),
    por_dia = least(100, greatest(1, coalesce((p->>'por_dia')::int, l.por_dia))),
    global_dia = least(20000, greatest(0, coalesce((p->>'global_dia')::int, l.global_dia))),
    pausado = coalesce((p->>'pausado')::boolean, l.pausado)
  where l.uno;
  return public.eg_admin_resumen();
end $$;

-- Lo que se le dice a quien cuida el recuerdo cuando se devuelve o se retira
create or replace function public.eg_mem_notas()
returns table (id text, nota text) language sql stable security definer set search_path = '' as $$
  select m.id, m.nota from public.eg_mem m where m.nota is not null and public.eg_mem_can_edit(m.id, auth.uid());
$$;

-- Fotos: publicadas, propias, o por revisar (solo quien revisa; las privadas no)
create or replace function public.eg_mem_file_read(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eg_mem m where m.id = p_id
    and (m.status = 'publicado' or public.eg_mem_can_edit(m.id, auth.uid()) or (m.status <> 'privado' and public.eg_es_admin())));
$$;

-- ---------- limpieza diaria ----------
create or replace function public.eg_limpieza()
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.eg_mem_offerings where created_at < now() - interval '30 days';
  delete from public.eg_mem_visits where day < current_date - 30;
  delete from public.eg_mem_quota where dia < current_date - 1;
  delete from public.eg_mem_invites where expires_at < now();
  delete from public.eg_admin_solicitudes where created_at < now() - interval '3 days';
  update public.eg_mem_reports set red = left(red, 12) where red is not null and length(red) > 12 and created_at < now() - interval '2 days';
$$;

do $$ declare f text; begin
  foreach f in array array['eg_es_admin()', 'eg_llave_crear()', 'eg_llave_hay()', 'eg_llave_usar(text)', 'eg_admin_entrar()', 'eg_admin_resumen()', 'eg_admin_lista(text)',
    'eg_admin_decidir(text,text,text,timestamptz)', 'eg_admin_ajustes(jsonb)', 'eg_mem_notas()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.eg_limpieza() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('evergrove-limpieza', '17 4 * * *', 'select public.eg_limpieza()');
