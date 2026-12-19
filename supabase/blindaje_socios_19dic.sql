-- Blindaje de socios (19/12/2026). Pegar entero en Supabase → SQL Editor → Run.
-- 1) El número de socio lo da la base de datos (sin duplicados).
-- 2) La verificación del carnet (QR) tiene límite de intentos por conexión.

-- ===== 1. Número de socio =====
create sequence if not exists public.socio_num_seq;

-- La secuencia sigue por el número más alto que ya existe.
select setval('public.socio_num_seq',
  coalesce((select max(nullif(regexp_replace(num, '\D', '', 'g'), '')::int) from public.profiles), 0) + 1,
  false);

create or replace function public.socio_num_asignar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.st = 'ok' and coalesce(new.num, '') = '' then
    new.num := 'EGB-' || lpad(nextval('public.socio_num_seq')::text, 3, '0');
  end if;
  return new;
end $$;

-- "zz" para que vaya después de profiles_protect (los triggers van por orden alfabético).
drop trigger if exists profiles_zz_num on public.profiles;
create trigger profiles_zz_num before insert or update on public.profiles
  for each row execute function public.socio_num_asignar();

-- Número único (solo si hoy no hay repetidos; si los hay, avisa y no lo crea).
do $$
begin
  if exists (select num from public.profiles where coalesce(num, '') <> '' group by num having count(*) > 1) then
    raise notice 'Hay números de socio repetidos: corrígelos y vuelve a ejecutar este bloque.';
  else
    create unique index if not exists profiles_num_unico on public.profiles (num) where coalesce(num, '') <> '';
  end if;
end $$;

-- ===== 2. Límite de intentos al verificar carnets =====
create table if not exists public.carnet_guard (
  k text primary key,          -- huella (hash) de la IP, nunca la IP
  n int not null default 0,
  since timestamptz not null default now()
);
alter table public.carnet_guard enable row level security;
revoke all on public.carnet_guard from anon, authenticated;

create or replace function public.verificar_carnet_seguro(t text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ip text := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', 'sin-ip'), ',', 1);
  clave text := encode(extensions.digest('egb-carnet:' || trim(ip), 'sha256'), 'hex');
  fila public.carnet_guard;
  res jsonb;
begin
  insert into public.carnet_guard as g (k, n, since) values (clave, 1, now())
  on conflict (k) do update
    set n = case when g.since < now() - interval '10 minutes' then 1 else g.n + 1 end,
        since = case when g.since < now() - interval '10 minutes' then now() else g.since end
  returning * into fila;
  if fila.n > 30 then
    raise exception 'Demasiados intentos. Espera unos minutos.' using errcode = 'P0429';
  end if;
  select to_jsonb(x) into res from public.verificar_carnet(t) x limit 1;
  return res;
end $$;

grant execute on function public.verificar_carnet_seguro(text) to anon, authenticated;

-- La función vieja deja de ser pública: ahora solo se usa a través de la nueva.
do $$
begin
  revoke execute on function public.verificar_carnet(text) from public, anon, authenticated;
exception when others then
  raise notice 'No he podido cerrar verificar_carnet(text): %', sqlerrm;
end $$;

-- ===== Comprobación =====
select 'siguiente número' as que, 'EGB-' || lpad((select last_value from public.socio_num_seq)::text, 3, '0') as valor
union all select 'índice único', case when exists (select 1 from pg_indexes where indexname = 'profiles_num_unico') then 'sí' else 'NO (hay repetidos)' end
union all select 'verificar_carnet pública', case when has_function_privilege('anon', 'public.verificar_carnet(text)', 'execute') then 'sí (mal)' else 'no (bien)' end
union all select 'verificar_carnet_seguro pública', case when has_function_privilege('anon', 'public.verificar_carnet_seguro(text)', 'execute') then 'sí (bien)' else 'no (mal)' end;
