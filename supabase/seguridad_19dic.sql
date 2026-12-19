-- Seguridad de la web (revisión de Bea, 19/12/2026).
-- Pégalo una vez en Supabase > SQL Editor > New query > Run. Se puede ejecutar más de una vez sin problema.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) Un socio NO puede aprobarse, verificarse ni cambiarse el número o la categoría.
--    Solo un organizador (public.is_admin() = true) puede cambiar esos campos.
--    Si un socio lo intenta, el cambio se ignora en silencio (el resto de su ficha sí se guarda).
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.profiles_protect()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  adm boolean := false;
begin
  begin
    adm := coalesce(public.is_admin(), false);
  exception when others then
    adm := false;
  end;
  -- El servidor (clave secreta) y los organizadores pueden cambiarlo todo.
  if adm or coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.st        := old.st;
    new.ver       := old.ver;
    new.num       := old.num;
    new.categoria := old.categoria;
    new.rech      := old.rech;
    new.since     := old.since;
    new.qr        := old.qr;
    -- Puede pedir que le enlacemos con su nombre en las clasificaciones, pero no aprobarlo él mismo.
    if new.link::text is distinct from old.link::text
       and coalesce(new.link::jsonb ->> 'st', '') = 'ok' then
      new.link := old.link;
    end if;
  else -- INSERT (alta nueva): siempre empieza pendiente de aprobar
    if coalesce(new.st, '') = 'ok' then
      new.st := 'pend';
    end if;
    new.ver := false;
    if coalesce(new.link::jsonb ->> 'st', '') = 'ok' then
      new.link := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect
  before insert or update on public.profiles
  for each row execute function public.profiles_protect();

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) Límite anti-spam del formulario de contacto (api/contact.js).
--    Guarda solo una "huella" de la conexión o del email, nunca el dato real.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.contact_guard (
  key          text primary key,
  count        integer not null default 0,
  window_start timestamptz not null default now()
);
alter table public.contact_guard enable row level security;
revoke all on public.contact_guard from anon, authenticated;
grant select, insert, update, delete on public.contact_guard to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) Comprobación (solo lee): reglas de acceso de cada tabla.
--    Pásale el resultado a Seguridad para revisarlo.
-- ─────────────────────────────────────────────────────────────────────────────
select tablename, policyname, cmd, qual, with_check
from pg_policies where schemaname = 'public'
order by tablename, policyname;
