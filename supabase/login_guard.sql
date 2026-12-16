-- Tabla del "portero" del inicio de sesión (api/login.js).
-- Pégalo una vez en Supabase > SQL Editor > New query > Run.
create table if not exists public.login_guard (
  email        text primary key,
  fails        integer not null default 0,
  phase        integer not null default 0,   -- 0 = normal, 1 = ya esperó 15 min, 2 = bloqueada 1 día
  locked_until timestamptz,
  last_fail_at timestamptz
);
-- Solo el servidor (clave secreta) puede leerla o cambiarla: nadie desde la web.
alter table public.login_guard enable row level security;
revoke all on public.login_guard from anon, authenticated;
-- El servidor (clave secreta = service_role) necesita permiso explícito para usarla.
grant select, insert, update, delete on public.login_guard to service_role;
