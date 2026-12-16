-- =====================================================================
-- El Gran Bartender · Seguridad de las fichas de socio (tabla profiles)
-- =====================================================================
-- Problema: al guardar su ficha, la web envía TODOS los campos, también
-- los que solo debe tocar la organización (st = aprobado, num = nº de
-- socio, ver = verificado, categoria, since, rech, link.st). Si la regla
-- RLS deja a cada socio editar su propia fila entera, cualquiera podría
-- aprobarse o ponerse "Organizador ✓" desde las herramientas del navegador.
--
-- Solución: un disparador que rechaza esos cambios si no los hace un
-- administrador (public.is_admin(), la misma función que ya usa la web).
--
-- CÓMO APLICARLO: Supabase → SQL Editor → pegar PASO 1 y ejecutar (solo
-- mira). Después pegar PASO 2 y ejecutar. Se puede deshacer con PASO 3.
-- =====================================================================


-- PASO 1 · Diagnóstico (no cambia nada): reglas actuales de la tabla
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('profiles', 'inscripciones');


-- PASO 2 · Protección de campos de la organización
create or replace function public.proteger_campos_socio()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- La clave de servicio y los administradores pueden cambiarlo todo
  if coalesce(auth.role(), '') = 'service_role' or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.st::text = 'ok' then
      raise exception 'Solo la organización puede aprobar socios';
    end if;
    return new;
  end if;

  if new.st        is distinct from old.st
  or new.num       is distinct from old.num
  or new.ver       is distinct from old.ver
  or new.categoria is distinct from old.categoria
  or new.since     is distinct from old.since
  or new.rech      is distinct from old.rech then
    raise exception 'Ese campo solo lo puede cambiar la organización';
  end if;

  -- El socio puede pedir una vinculación (link.st = "pend"), pero no aprobarla
  if new.link is distinct from old.link
     and new.link is not null
     and coalesce(new.link->>'st', '') <> 'pend' then
    raise exception 'La vinculación la valida la organización';
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_campos_socio on public.profiles;
create trigger proteger_campos_socio
  before insert or update on public.profiles
  for each row execute function public.proteger_campos_socio();


-- PASO 3 · Deshacer (solo si algo falla)
-- drop trigger if exists proteger_campos_socio on public.profiles;
-- drop function if exists public.proteger_campos_socio();
