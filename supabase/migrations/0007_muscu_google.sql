-- =====================================================================
-- Séances de musculation venues de Google Agenda
-- Une séance copiée depuis Google garde l'identifiant de l'événement,
-- pour ne jamais la copier deux fois.
-- =====================================================================

alter table public.workouts add column google_event_id text check (char_length(google_event_id) <= 300);

create unique index workouts_owner_google_event_uidx
  on public.workouts (owner_id, google_event_id)
  where google_event_id is not null;
