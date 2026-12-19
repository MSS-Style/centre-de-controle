-- =====================================================================
-- Phase 2 : tâches et musculation
-- Par défaut tout est privé. Un élément marqué « foyer » est visible
-- et modifiable par les membres du foyer ; seul son auteur peut le supprimer.
-- =====================================================================

-- ---------- Tâches ----------
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  visibility   text not null default 'private' check (visibility in ('private', 'household')),
  title        text not null check (char_length(title) between 1 and 200),
  priority     smallint not null default 2 check (priority between 1 and 3), -- 1 haute, 2 normale, 3 basse
  due_date     date,
  note         text not null default '',
  done         boolean not null default false,
  done_at      timestamptz,
  created_at   timestamptz not null default now(),
  check (visibility = 'private' or household_id is not null)
);
create index tasks_owner_idx on public.tasks (owner_id);
create index tasks_household_idx on public.tasks (household_id) where visibility = 'household';
alter table public.tasks enable row level security;

create policy "tâches : lecture" on public.tasks for select to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()));
create policy "tâches : création" on public.tasks for insert to authenticated
  with check (owner_id = (select auth.uid()) and (household_id is null or household_id = public.my_household_id()));
create policy "tâches : modification" on public.tasks for update to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()))
  with check (household_id is null or household_id = public.my_household_id());
create policy "tâches : suppression" on public.tasks for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------- Séances de musculation ----------
create table public.workouts (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  visibility   text not null default 'private' check (visibility in ('private', 'household')),
  title        text not null check (char_length(title) between 1 and 120),
  scheduled_on date not null,
  note         text not null default '',
  is_template  boolean not null default false,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  check (visibility = 'private' or household_id is not null)
);
create index workouts_owner_date_idx on public.workouts (owner_id, scheduled_on);
alter table public.workouts enable row level security;

create policy "séances : lecture" on public.workouts for select to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()));
create policy "séances : création" on public.workouts for insert to authenticated
  with check (owner_id = (select auth.uid()) and (household_id is null or household_id = public.my_household_id()));
create policy "séances : modification" on public.workouts for update to authenticated
  using (owner_id = (select auth.uid()) or (visibility = 'household' and household_id = public.my_household_id()))
  with check (household_id is null or household_id = public.my_household_id());
create policy "séances : suppression" on public.workouts for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Accès à une séance (security definer : évite de répéter la règle et les boucles RLS).
create or replace function public.can_access_workout(p_workout_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workouts w
    where w.id = p_workout_id
      and (w.owner_id = (select auth.uid())
           or (w.visibility = 'household' and w.household_id = public.my_household_id()))
  );
$$;
revoke all on function public.can_access_workout(uuid) from public, anon;
grant execute on function public.can_access_workout(uuid) to authenticated;

-- ---------- Exercices d'une séance ----------
create table public.workout_exercises (
  id          uuid primary key default gen_random_uuid(),
  workout_id  uuid not null references public.workouts (id) on delete cascade,
  position    integer not null default 0,
  name        text not null check (char_length(name) between 1 and 120),
  sets        smallint check (sets between 0 and 100),
  reps        text not null default '' check (char_length(reps) <= 20), -- ex. « 10 » ou « 8-12 »
  load_kg     numeric(6, 2) check (load_kg >= 0),
  note        text not null default '',
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index workout_exercises_workout_idx on public.workout_exercises (workout_id, position);
alter table public.workout_exercises enable row level security;

create policy "exercices : lecture" on public.workout_exercises for select to authenticated
  using (public.can_access_workout(workout_id));
create policy "exercices : création" on public.workout_exercises for insert to authenticated
  with check (public.can_access_workout(workout_id));
create policy "exercices : modification" on public.workout_exercises for update to authenticated
  using (public.can_access_workout(workout_id))
  with check (public.can_access_workout(workout_id));
create policy "exercices : suppression" on public.workout_exercises for delete to authenticated
  using (public.can_access_workout(workout_id));

-- ---------- Réutiliser une séance (copie avec ses exercices) ----------
create or replace function public.duplicate_workout(p_workout_id uuid, p_date date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_new uuid;
begin
  insert into public.workouts (title, scheduled_on, visibility, household_id)
  select w.title, p_date, 'private', null
  from public.workouts w where w.id = p_workout_id
  returning id into v_new;
  if v_new is null then raise exception 'Séance introuvable'; end if;

  insert into public.workout_exercises (workout_id, position, name, sets, reps, load_kg)
  select v_new, e.position, e.name, e.sets, e.reps, e.load_kg
  from public.workout_exercises e where e.workout_id = p_workout_id;

  return v_new;
end;
$$;
revoke all on function public.duplicate_workout(uuid, date) from public, anon;
grant execute on function public.duplicate_workout(uuid, date) to authenticated;

-- ---------- Droits (ce projet n'en donne aucun par défaut) ----------
-- La modification ne touche jamais l'auteur (owner_id) ni la séance parente (workout_id).
grant select, insert, delete on public.tasks to authenticated;
grant update (title, priority, due_date, note, done, done_at, visibility, household_id) on public.tasks to authenticated;
grant select, insert, delete on public.workouts to authenticated;
grant update (title, scheduled_on, note, is_template, completed_at, visibility, household_id) on public.workouts to authenticated;
grant select, insert, delete on public.workout_exercises to authenticated;
grant update (position, name, sets, reps, load_kg, note, done) on public.workout_exercises to authenticated;
