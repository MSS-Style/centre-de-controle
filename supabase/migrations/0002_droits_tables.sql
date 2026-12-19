-- Ce projet Supabase ne donne pas de droits automatiques sur les nouvelles tables.
-- On accorde explicitement le strict nécessaire aux utilisateurs connectés ;
-- la RLS filtre ensuite ligne par ligne. Les ajouts passent par les fonctions RPC.
grant select, update on public.profiles to authenticated;
grant select, update on public.households to authenticated;
grant select on public.household_members to authenticated;
grant select on public.household_invitations to authenticated;
