-- Arreglo 2 del número de socio (19/12/2026). Pegar entero en Supabase → SQL Editor → Run.
-- El primer socio tenía guardado EGB-000. Pasa a EGB-001 y el contador sigue en EGB-002.

do $$
begin
  -- El editor de SQL no es organizador: nos identificamos como servidor solo en este bloque
  -- para que el trigger profiles_protect deje cambiar el número.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  update public.profiles set num = 'EGB-001' where num = 'EGB-000';
  perform setval('public.socio_num_seq',
    greatest(coalesce((select max(nullif(regexp_replace(num, '\D', '', 'g'), '')::int) from public.profiles), 0), 1) + 1,
    false);
end $$;

-- Comprobación
select socio, estado, numero from (
  select 1 as o, created_at, name as socio, st as estado, num as numero from public.profiles
  union all
  select 2, null, '→ SIGUIENTE NÚMERO', '',
         'EGB-' || lpad((select case when is_called then last_value + 1 else last_value end from public.socio_num_seq)::text, 3, '0')
) t order by o, created_at;
