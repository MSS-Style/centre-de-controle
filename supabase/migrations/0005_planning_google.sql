-- =====================================================================
-- Phase 4 : planning (événements de travail) et connexion Google Agenda
-- =====================================================================

-- ---------- Événements de travail (gardes, postes…) ----------
create table public.work_events (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  visibility   text not null default 'private' check (visibility in ('private', 'household')),
  title        text not null check (char_length(title) between 1 and 120),
  kind         text not null default 'poste' check (kind in ('garde', 'poste', 'autre')),
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  check (ends_at > starts_at),
  check (visibility = 'private' or household_id is not null)
);
create index work_events_owner_start_idx on public.work_events (owner_id, starts_at);
create index work_events_household_start_idx on public.work_events (household_id, starts_at) where visibility = 'household';
alter table public.work_events enable row level security;

create policy "travail : lecture" on public.work_events for select to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()));
create policy "travail : création" on public.work_events for insert to authenticated
  with check (owner_id = (select auth.uid()) and (household_id is null or household_id = public.my_household_id()));
create policy "travail : modification" on public.work_events for update to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()))
  with check (household_id is null or household_id = public.my_household_id());
create policy "travail : suppression" on public.work_events for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, delete on public.work_events to authenticated;
grant update (title, kind, starts_at, ends_at, note, visibility, household_id) on public.work_events to authenticated;

-- ---------- Connexion Google (une ligne par compte) ----------
-- Les jetons sont chiffrés par le serveur de l'appli (AES-256-GCM) avant
-- d'arriver ici : même lue, cette table ne révèle aucun jeton utilisable.
-- Chacun ne voit et ne modifie que sa propre ligne.
create table public.google_connections (
  user_id           uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  google_email      text not null default '',
  scopes            text not null default '',
  refresh_token_enc text not null,
  access_token_enc  text,
  access_expires_at timestamptz,
  updated_at        timestamptz not null default now()
);
alter table public.google_connections enable row level security;

create policy "google : sa propre connexion" on public.google_connections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.google_connections to authenticated;
