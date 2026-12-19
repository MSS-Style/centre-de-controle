-- =====================================================================
-- Phase 1 : profils, foyer, invitations
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- RLS activée sur toutes les tables : personne ne voit rien par défaut,
-- seules les règles ci-dessous ouvrent l'accès.
-- =====================================================================

-- ---------- Profils (un par compte Google) ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url  text,
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Crée automatiquement le profil à la première connexion.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Foyer ----------
create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);
alter table public.households enable row level security;

-- Un compte appartient à un seul foyer (user_id unique).
create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null unique references public.profiles (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
alter table public.household_members enable row level security;

-- Invitations : un code à usage unique, valable 7 jours.
create table public.household_invitations (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code         text not null unique,
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  used_by      uuid references auth.users (id),
  used_at      timestamptz
);
alter table public.household_invitations enable row level security;

-- ---------- Fonction utilitaire : mon foyer ----------
-- security definer pour éviter que les règles RLS s'appellent en boucle.
create or replace function public.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = (select auth.uid());
$$;

-- ---------- Règles RLS ----------
-- Profils : je vois le mien et ceux des membres de mon foyer ; je ne modifie que le mien.
create policy "profils visibles par soi et son foyer" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or id in (select user_id from public.household_members where household_id = public.my_household_id())
  );
create policy "profil modifiable par soi" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Foyer : visible et renommable par ses membres uniquement.
create policy "foyer visible par ses membres" on public.households
  for select to authenticated
  using (id = public.my_household_id());
create policy "foyer modifiable par ses membres" on public.households
  for update to authenticated
  using (id = public.my_household_id())
  with check (id = public.my_household_id());

-- Membres : visibles par les membres du même foyer.
-- Ajouts/retraits uniquement via les fonctions ci-dessous.
create policy "membres visibles dans le foyer" on public.household_members
  for select to authenticated
  using (household_id = public.my_household_id());

-- Invitations : visibles par les membres du foyer qui les a créées.
create policy "invitations visibles dans le foyer" on public.household_invitations
  for select to authenticated
  using (household_id = public.my_household_id());

-- ---------- Actions contrôlées (RPC) ----------
-- Créer mon foyer (si je n'en ai pas déjà un).
create or replace function public.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  if exists (select 1 from public.household_members where user_id = v_uid) then
    raise exception 'Tu fais déjà partie d''un foyer';
  end if;
  insert into public.households (name, created_by) values (trim(p_name), v_uid) returning id into v_id;
  insert into public.household_members (household_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end;
$$;

-- Générer un code d'invitation pour mon foyer.
create or replace function public.create_invitation()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_hid  uuid := public.my_household_id();
  v_code text;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  if v_hid is null then raise exception 'Crée d''abord ton foyer'; end if;
  v_code := replace(gen_random_uuid()::text, '-', '');
  insert into public.household_invitations (household_id, code, created_by)
  values (v_hid, v_code, v_uid);
  return v_code;
end;
$$;

-- Rejoindre un foyer avec un code.
create or replace function public.accept_invitation(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.household_invitations%rowtype;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  if exists (select 1 from public.household_members where user_id = v_uid) then
    raise exception 'Tu fais déjà partie d''un foyer';
  end if;
  select * into v_inv from public.household_invitations
   where code = p_code and used_at is null and expires_at > now()
   for update;
  if not found then raise exception 'Invitation invalide ou expirée'; end if;
  insert into public.household_members (household_id, user_id, role) values (v_inv.household_id, v_uid, 'member');
  update public.household_invitations set used_by = v_uid, used_at = now() where id = v_inv.id;
  return v_inv.household_id;
end;
$$;

-- Les fonctions ne sont appelables que par des utilisateurs connectés.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.my_household_id() from public, anon;
revoke all on function public.create_household(text) from public, anon;
revoke all on function public.create_invitation() from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.my_household_id() to authenticated;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_invitation() to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
