begin;

-- Fix for pre_registrations RLS policy that was preventing public inserts
-- The restrictive policy was too strict for anonymous users.
drop policy if exists pre_registrations_center_isolation on public.pre_registrations;
create policy pre_registrations_center_isolation
  on public.pre_registrations
  as restrictive
  for all
  using (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()))
  with check (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()));

-- Fix for formation_packs RLS policy (if it exists and is used)
drop policy if exists formation_packs_center_isolation on public.formation_packs;
create policy formation_packs_center_isolation
  on public.formation_packs
  as restrictive
  for all
  using (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()))
  with check (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()));

-- Fix for trainings RLS policy (to ensure public access to default center trainings)
drop policy if exists trainings_center_isolation on public.trainings;
create policy trainings_center_isolation
  on public.trainings
  as restrictive
  for all
  using (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()))
  with check (center_id = coalesce(public.get_my_center_id(), public.get_default_center_id()));

-- Ensure public insert policy for pre_registrations is correct
drop policy if exists pre_registrations_public_insert on public.pre_registrations;
create policy pre_registrations_public_insert
  on public.pre_registrations
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

-- Ensure public insert policy for pre_inscriptions is correct
drop policy if exists pre_inscriptions_public_insert on public.pre_inscriptions;
create policy pre_inscriptions_public_insert
  on public.pre_inscriptions
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

commit;
