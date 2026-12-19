-- =====================================================================
-- Phase 5 : emails à traiter (Gmail en lecture seule)
-- On ne stocke PAS les emails : seulement, par fil Gmail, le statut
-- « traité » et une note. Strictement privé : chacun ne voit que ses lignes.
-- =====================================================================

create table public.email_states (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  thread_id   text not null check (char_length(thread_id) between 1 and 64),
  handled_at  timestamptz,
  note        text not null default '' check (char_length(note) <= 2000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, thread_id)
);
alter table public.email_states enable row level security;

create policy "emails : ses propres lignes" on public.email_states for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, delete on public.email_states to authenticated;
-- thread_id est inclus pour que l'« upsert » fonctionne (il réécrit la même valeur).
grant update (thread_id, handled_at, note, updated_at) on public.email_states to authenticated;
