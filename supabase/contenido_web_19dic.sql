-- Panel que guarda de verdad (19/12/2026). Pegar entero en Supabase → SQL Editor → Run.
-- 1) Tabla contenido_web: cambios del panel (ediciones y próxima edición). Leer: todo el mundo. Escribir: solo organizadores.
-- 2) Carpeta de fotos "fotos-panel" en Storage. Ver: todo el mundo. Subir o borrar: solo organizadores.

-- ===== 1. Tabla =====
create table if not exists public.contenido_web (
  clave text primary key check (clave in ('ediciones', 'proxima')),
  datos jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  por uuid default auth.uid(),
  constraint contenido_web_tamano check (pg_column_size(datos) < 1500000)
);

alter table public.contenido_web enable row level security;
grant select on public.contenido_web to anon, authenticated;
grant insert, update, delete on public.contenido_web to authenticated;

drop policy if exists "contenido: leer todos" on public.contenido_web;
create policy "contenido: leer todos" on public.contenido_web for select using (true);
drop policy if exists "contenido: crear organizador" on public.contenido_web;
create policy "contenido: crear organizador" on public.contenido_web for insert to authenticated with check (public.is_admin());
drop policy if exists "contenido: cambiar organizador" on public.contenido_web;
create policy "contenido: cambiar organizador" on public.contenido_web for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "contenido: borrar organizador" on public.contenido_web;
create policy "contenido: borrar organizador" on public.contenido_web for delete to authenticated using (public.is_admin());

-- Guarda quién y cuándo cambió cada cosa.
create or replace function public.contenido_web_sello()
returns trigger language plpgsql as $$
begin
  new.actualizado := now();
  new.por := auth.uid();
  return new;
end $$;
drop trigger if exists contenido_web_sello on public.contenido_web;
create trigger contenido_web_sello before insert or update on public.contenido_web
  for each row execute function public.contenido_web_sello();

-- ===== 2. Carpeta de fotos =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-panel', 'fotos-panel', true, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png'];

drop policy if exists "fotos-panel: subir organizador" on storage.objects;
create policy "fotos-panel: subir organizador" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-panel' and public.is_admin());
drop policy if exists "fotos-panel: cambiar organizador" on storage.objects;
create policy "fotos-panel: cambiar organizador" on storage.objects for update to authenticated
  using (bucket_id = 'fotos-panel' and public.is_admin());
drop policy if exists "fotos-panel: borrar organizador" on storage.objects;
create policy "fotos-panel: borrar organizador" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-panel' and public.is_admin());

-- ===== Comprobación =====
select 'tabla contenido_web con RLS' as que,
       case when (select relrowsecurity from pg_class where oid = 'public.contenido_web'::regclass) then 'sí (bien)' else 'NO' end as valor
union all select 'reglas de contenido_web', (select count(*)::text from pg_policies where tablename = 'contenido_web')
union all select 'carpeta fotos-panel pública', coalesce((select case when public then 'sí (bien)' else 'no' end from storage.buckets where id = 'fotos-panel'), 'NO EXISTE')
union all select 'reglas de fotos-panel', (select count(*)::text from pg_policies where schemaname = 'storage' and policyname like 'fotos-panel%');
