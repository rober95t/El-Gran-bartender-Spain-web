-- Seguridad de la web, 2.ª parte (Bea, 19/12/2026).
-- Pégalo en Supabase > SQL Editor > New query > Run. Si sale el aviso "Potential issue detected", pulsa "Run query":
-- es por los "drop policy/trigger if exists", que solo quitan versiones antiguas de estas mismas reglas.
-- Se puede ejecutar más de una vez.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) Inscripciones: cerrar la tabla con reglas claras.
--    - Un socio solo puede crear y ver SU inscripción.
--    - Solo un organizador puede verlas todas, cambiarlas o borrarlas.
--    - El estado (pendiente, aceptada...) solo lo cambia un organizador.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.inscripciones enable row level security;

drop policy if exists "insc crear la propia" on public.inscripciones;
create policy "insc crear la propia" on public.inscripciones
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "insc ver propia o admin" on public.inscripciones;
create policy "insc ver propia o admin" on public.inscripciones
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "insc cambiar solo admin" on public.inscripciones;
create policy "insc cambiar solo admin" on public.inscripciones
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "insc borrar solo admin" on public.inscripciones;
create policy "insc borrar solo admin" on public.inscripciones
  for delete to authenticated using (public.is_admin());

create or replace function public.inscripciones_protect()
returns trigger language plpgsql security definer set search_path = public as $$
declare adm boolean := false;
begin
  begin adm := coalesce(public.is_admin(), false); exception when others then adm := false; end;
  if adm or coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if tg_op = 'INSERT' then
    new.estado := 'pendiente';
  else
    new.estado := old.estado;
  end if;
  return new;
end; $$;

drop trigger if exists inscripciones_protect on public.inscripciones;
create trigger inscripciones_protect
  before insert or update on public.inscripciones
  for each row execute function public.inscripciones_protect();

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) Comprobación (solo lee). Sale UNA tabla: hazle una captura y pásamela.
--    - Cada tabla: si tiene las reglas (RLS) activadas y cuántas reglas tiene.
--    - Cada función especial: si comprueba que quien la usa es organizador.
-- ─────────────────────────────────────────────────────────────────────────────
select 'tabla' as tipo, c.relname as nombre,
       case when c.relrowsecurity then 'RLS activado' else '¡RLS DESACTIVADO!' end as estado,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)::text || ' reglas' as detalle
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
union all
select 'funcion', p.proname,
       case when pg_get_functiondef(p.oid) ilike '%is_admin%' or p.proname = 'is_admin'
            then 'comprueba organizador' else 'no comprueba organizador' end,
       case when p.prosecdef then 'security definer' else 'normal' end
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('admin_delete_user', 'verificar_carnet', 'is_admin')
order by 1 desc, 2;
