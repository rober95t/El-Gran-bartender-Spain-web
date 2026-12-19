-- Arreglo del número de socio (19/12/2026). Pegar entero en Supabase → SQL Editor → Run.
-- La base de datos no tenía ningún número de socio guardado (por eso salía EGB-001).
-- Esto da número, por orden de alta, a los socios aprobados que aún no lo tienen.

do $$
declare r record;
begin
  -- El editor de SQL no es un organizador: nos identificamos como servidor solo durante este bloque
  -- para que el trigger profiles_protect deje guardar el número.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  for r in select id from public.profiles
           where st = 'ok' and coalesce(num, '') = ''
           order by created_at
  loop
    update public.profiles
       set num = 'EGB-' || lpad(nextval('public.socio_num_seq')::text, 3, '0')
     where id = r.id;
  end loop;
end $$;

-- Comprobación: socios con su número y, al final, el siguiente que se dará.
select socio, estado, numero from (
  select 1 as o, created_at, name as socio, st as estado, num as numero from public.profiles
  union all
  select 2, null, '→ SIGUIENTE NÚMERO', '',
         'EGB-' || lpad((select case when is_called then last_value + 1 else last_value end from public.socio_num_seq)::text, 3, '0')
) t order by o, created_at;
