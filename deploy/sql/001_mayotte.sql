-- Carte de Mayotte (mayotte.toufatech.com) : contributions des visiteurs, validées par l'administrateur.
-- Tout passe par des fonctions SECURITY DEFINER : la table n'est jamais lisible ni modifiable directement.
-- À rejouer sans risque (idempotent).

create table if not exists public.mayotte_docs(
  path text primary key check (path ~ '^[a-z_]+/[A-Za-z0-9._-]{1,120}$'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.mayotte_docs enable row level security;
revoke all on public.mayotte_docs from anon, authenticated;

-- Administrateurs : adresses e-mail des comptes autorisés à valider
create table if not exists public.mayotte_admins(email text primary key);
alter table public.mayotte_admins enable row level security;
revoke all on public.mayotte_admins from anon, authenticated;

create or replace function public.mayotte_est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'role','') = 'authenticated'
     and exists(select 1 from public.mayotte_admins a where lower(a.email) = lower(coalesce(auth.jwt()->>'email','')));
$$;

-- Documents publics (contenus validés) et files d'attente des visiteurs (identifiant aléatoire)
create or replace function public.mayotte_lecture_publique(p text) returns boolean language sql immutable as $$
  select p ~ '^(approved|photos|quizzes)/';
$$;
create or replace function public.mayotte_file_visiteur(p text) returns boolean language sql immutable as $$
  select p ~ '^(suggestions|photo_queue|quiz_queue)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

create or replace function public.mayotte_get(p text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb;
begin
  if not (public.mayotte_est_admin() or public.mayotte_lecture_publique(p) or public.mayotte_file_visiteur(p)) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  select data into d from public.mayotte_docs where path = p;
  return d;
end $$;

create or replace function public.mayotte_set(p text, d jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.mayotte_est_admin() then
    if not public.mayotte_file_visiteur(p) then raise exception 'acces refuse' using errcode = '42501'; end if;
    if pg_column_size(d) > 250000 or jsonb_typeof(d->'items') is distinct from 'array' or jsonb_array_length(d->'items') > 200 then
      raise exception 'contenu trop volumineux' using errcode = '22023';
    end if;
  end if;
  insert into public.mayotte_docs(path, data, updated_at) values (p, d, now())
  on conflict (path) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.mayotte_delete(p text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.mayotte_est_admin() then raise exception 'acces refuse' using errcode = '42501'; end if;
  delete from public.mayotte_docs where path = p;
end $$;

create or replace function public.mayotte_list(prefix text) returns table(path text, data jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.mayotte_est_admin() or prefix in ('approved','photos','quizzes')) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  return query select m.path, m.data from public.mayotte_docs m where m.path like prefix || '/%';
end $$;

revoke all on function public.mayotte_get(text), public.mayotte_set(text,jsonb), public.mayotte_delete(text), public.mayotte_list(text), public.mayotte_est_admin() from public;
grant execute on function public.mayotte_get(text), public.mayotte_set(text,jsonb), public.mayotte_delete(text), public.mayotte_list(text), public.mayotte_est_admin() to anon, authenticated;

-- Photos : dépôt public en écriture (noms aléatoires, images de 6 Mo max), suppression réservée à l'admin
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mayotte', 'mayotte', true, 6291456, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 6291456, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists mayotte_depot on storage.objects;
create policy mayotte_depot on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'mayotte' and name ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$');
drop policy if exists mayotte_admin_suppr on storage.objects;
create policy mayotte_admin_suppr on storage.objects for delete to authenticated
  using (bucket_id = 'mayotte' and public.mayotte_est_admin());

notify pgrst, 'reload schema';
select 'MAYOTTE_SQL_OK' as resultat;
