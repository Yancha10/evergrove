-- Evergrove · topes para que nadie llene el mundo de lápidas
-- -----------------------------------------------------------------------------
-- Solo añade (dos tablas eg_mem_*) y sustituye tres funciones propias. Se comprueba en el
-- servidor: cambiar el juego en el navegador no sirve para saltárselo.
--   * por persona: 12 recuerdos en total y 5 nuevos al día
--   * por conexión a internet: 12 nuevos al día (si alguien borra sus datos para ser «otra
--     persona», sigue contando). No se guarda la dirección: solo una huella con sal que
--     cambia cada día, y se borra a los dos días.
--   * en total: 400 nuevos al día. Si se pasa, se para hasta el día siguiente.
--   * archivos: 60 por recuerdo, 40 MB por persona y 900 MB en total.
-- Los números se cambian en la tabla, sin publicar nada:
--   update public.eg_mem_limits set por_dia = 8;
--   update public.eg_mem_limits set pausado = true;   -- no se crean recuerdos nuevos
-- -----------------------------------------------------------------------------
create table if not exists public.eg_mem_limits (
  uno boolean primary key default true check (uno),
  total int not null default 12,
  por_dia int not null default 5,
  por_red_dia int not null default 12,
  global_dia int not null default 400,
  cambios_dia int not null default 400,
  mb_persona int not null default 40,
  mb_total int not null default 900,
  pausado boolean not null default false,
  sal text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
insert into public.eg_mem_limits (uno) values (true) on conflict do nothing;

create table if not exists public.eg_mem_quota (
  dia date not null default current_date,
  clave text not null,
  n int not null default 0,
  primary key (dia, clave)
);
alter table public.eg_mem_limits enable row level security;
alter table public.eg_mem_quota enable row level security;
revoke all on public.eg_mem_limits, public.eg_mem_quota from public, anon, authenticated;

-- Suma uno al contador de hoy y devuelve cuántos van (la fila queda bloqueada: mil peticiones
-- a la vez se cuentan una detrás de otra).
create or replace function public.eg_mem_cuenta(p_clave text)
returns int language sql volatile security definer set search_path = '' as $$
  insert into public.eg_mem_quota as q (dia, clave, n) values (current_date, p_clave, 1)
  on conflict (dia, clave) do update set n = q.n + 1 returning q.n;
$$;
revoke all on function public.eg_mem_cuenta(text) from public, anon, authenticated;

create or replace function public.eg_mem_save(p_id text, p_data jsonb, p_x double precision, p_z double precision, p_yaw double precision, p_public boolean)
returns table (id text, status text) language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  st text := case when p_public then 'pendiente' else 'privado' end;
  l public.eg_mem_limits;
  h json;
  ip text;
begin
  if me is null then raise exception 'sin identidad'; end if;
  if pg_column_size(p_data) >= 200000 then raise exception 'demasiado_grande'; end if;
  select * into l from public.eg_mem_limits where uno;
  if p_id is not null and exists (select 1 from public.eg_mem m where m.id = p_id) then
    if not public.eg_mem_can_edit(p_id, me) then raise exception 'no_permitido'; end if;
    if public.eg_mem_cuenta('c:' || me) > l.cambios_dia then raise exception 'despacio'; end if;
    update public.eg_mem m set data = p_data, x = p_x, z = p_z, yaw = p_yaw,
      status = case when m.status = 'retirado' then 'retirado' else st end, updated_at = now()
      where m.id = p_id;
    return query select m.id, m.status from public.eg_mem m where m.id = p_id;
  else
    if l.pausado then raise exception 'tope_pausado'; end if;
    delete from public.eg_mem_quota q where q.dia < current_date - 1;
    -- primero el contador propio: su fila bloqueada pone en cola las peticiones de la misma persona
    if public.eg_mem_cuenta('u:' || me) > l.por_dia then raise exception 'tope_dia'; end if;
    if (select count(*) from public.eg_mem m where m.owner = me) >= l.total then raise exception 'tope_total'; end if;
    h := nullif(current_setting('request.headers', true), '')::json;
    ip := coalesce(h->>'cf-connecting-ip', btrim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)));
    if coalesce(ip, '') <> '' then
      if public.eg_mem_cuenta('r:' || encode(sha256(convert_to(ip || current_date || l.sal, 'UTF8')), 'hex')) > l.por_red_dia then raise exception 'tope_red'; end if;
    end if;
    if public.eg_mem_cuenta('todos') > l.global_dia then raise exception 'tope_global'; end if;
    return query insert into public.eg_mem as m (id, owner, data, x, z, yaw, status)
      values (coalesce(left(p_id, 40), substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)), me, p_data, p_x, p_z, p_yaw, st)
      returning m.id, m.status;
  end if;
end $$;

create or replace function public.eg_mem_file_write(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.eg_mem_can_edit(p_id, auth.uid())
     and (select count(*) from storage.objects o where o.bucket_id = 'recuerdos' and (storage.foldername(o.name))[1] = p_id) < 60
     and (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o where o.bucket_id = 'recuerdos'
            and (storage.foldername(o.name))[1] in (select m.id from public.eg_mem m where m.owner = (select k.owner from public.eg_mem k where k.id = p_id)))
         < (select l.mb_persona from public.eg_mem_limits l) * 1048576::bigint
     and (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o where o.bucket_id = 'recuerdos')
         < (select l.mb_total from public.eg_mem_limits l) * 1048576::bigint;
$$;

-- Avisos: como mucho 10 al día por persona
create or replace function public.eg_mem_report(p_id text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sin identidad'; end if;
  if public.eg_mem_cuenta('a:' || me) > 10 then raise exception 'despacio'; end if;
  insert into public.eg_mem_reports (memorial, reporter, reason) values (p_id, me, left(coalesce(p_reason, ''), 300)) on conflict do nothing;
  if (select count(*) from public.eg_mem_reports r where r.memorial = p_id) >= 3 then
    update public.eg_mem m set status = 'retirado' where m.id = p_id and m.status = 'publicado';
  end if;
end $$;
