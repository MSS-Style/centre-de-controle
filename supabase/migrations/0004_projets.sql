-- =====================================================================
-- Phase 3 : projets (onglets de la barre latérale)
-- Projet privé ou partagé avec le foyer. Partagé : les deux membres
-- modifient tout et écrivent dans le journal ; seul le créateur supprime
-- le projet ; chaque note n'est modifiable que par son auteur.
-- =====================================================================

create table public.projects (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  visibility   text not null default 'private' check (visibility in ('private', 'household')),
  title        text not null check (char_length(title) between 1 and 80),
  description  text not null default '',
  color        text not null default 'ocean' check (color in ('ocean', 'lagoon', 'terracotta', 'sunset', 'sand', 'plum')),
  icon         text not null default 'luggage' check (char_length(icon) <= 30),
  status       text not null default 'active' check (status in ('active', 'done', 'archived')),
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  check (visibility = 'private' or household_id is not null)
);
create index projects_owner_idx on public.projects (owner_id);
create index projects_household_idx on public.projects (household_id) where visibility = 'household';
alter table public.projects enable row level security;

create policy "projets : lecture" on public.projects for select to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()));
create policy "projets : création" on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()) and (household_id is null or household_id = public.my_household_id()));
create policy "projets : modification" on public.projects for update to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()))
  with check (household_id is null or household_id = public.my_household_id());
create policy "projets : suppression" on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.can_access_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (p.owner_id = (select auth.uid())
           or (p.visibility = 'household' and p.household_id = public.my_household_id()))
  );
$$;
revoke all on function public.can_access_project(uuid) from public, anon;
grant execute on function public.can_access_project(uuid) to authenticated;

-- ---------- Étapes à cocher (donnent le % d'avancement) ----------
create table public.project_steps (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  done        boolean not null default false,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index project_steps_project_idx on public.project_steps (project_id, position);
alter table public.project_steps enable row level security;
create policy "étapes : tout via le projet" on public.project_steps for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- ---------- Prochaines actions datées (iront dans le planning) ----------
create table public.project_actions (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  due_date    date,
  done        boolean not null default false,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index project_actions_project_idx on public.project_actions (project_id, due_date);
alter table public.project_actions enable row level security;
create policy "actions : tout via le projet" on public.project_actions for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- ---------- Journal de notes (daté, avec auteur) ----------
create table public.project_notes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 5000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);
create index project_notes_project_idx on public.project_notes (project_id, created_at desc);
alter table public.project_notes enable row level security;
create policy "notes : lecture" on public.project_notes for select to authenticated
  using (public.can_access_project(project_id));
create policy "notes : écriture" on public.project_notes for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_access_project(project_id));
create policy "notes : modification par l'auteur" on public.project_notes for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "notes : suppression par l'auteur" on public.project_notes for delete to authenticated
  using (author_id = (select auth.uid()));

-- ---------- Droits (ce projet Supabase n'en donne aucun par défaut) ----------
grant select, insert, delete on public.projects to authenticated;
grant update (title, description, color, icon, status, position, visibility, household_id) on public.projects to authenticated;
grant select, insert, delete on public.project_steps to authenticated;
grant update (title, done, position) on public.project_steps to authenticated;
grant select, insert, delete on public.project_actions to authenticated;
grant update (title, due_date, done) on public.project_actions to authenticated;
grant select, insert, delete on public.project_notes to authenticated;
grant update (body, updated_at) on public.project_notes to authenticated;
