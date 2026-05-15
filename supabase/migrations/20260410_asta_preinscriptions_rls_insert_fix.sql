begin;

alter table if exists public.pre_inscriptions enable row level security;

-- Nettoyage des policies existantes pour eviter les conflits (notamment les policies "restrictive")
drop policy if exists pre_inscriptions_center_isolation on public.pre_inscriptions;
drop policy if exists pre_inscriptions_public_insert on public.pre_inscriptions;
drop policy if exists pre_inscriptions_staff_read on public.pre_inscriptions;
drop policy if exists pre_inscriptions_staff_manage on public.pre_inscriptions;

-- Insertion publique: formulaire pre-inscription (utilisateur non connecte)
create policy pre_inscriptions_public_insert
  on public.pre_inscriptions
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

-- Lecture interne: equipe admin / secretaire / formateur du meme centre
create policy pre_inscriptions_staff_read
  on public.pre_inscriptions
  for select
  to authenticated
  using (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer')
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

-- Gestion interne: admin + secretaire (validation/rejet)
create policy pre_inscriptions_staff_manage
  on public.pre_inscriptions
  for update
  to authenticated
  using (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary')
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  )
  with check (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary')
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

commit;

