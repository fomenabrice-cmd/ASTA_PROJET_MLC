begin;

-- Fix for admin visibility of pre-registrations
-- Ensure the admin user is assigned to the default center if they don't have one
-- or if there's a mismatch.

-- 1. Get the default center ID
do $$
declare
  v_default_center_id uuid;
begin
  select id into v_default_center_id from public.centers order by created_at asc limit 1;

  -- 2. Assign all profiles to the default center if they don't have one
  update public.profiles
  set center_id = v_default_center_id
  where center_id is null;

  -- 3. Ensure all pre-registrations and pre-inscriptions are assigned to the default center if they are currently mismatched or null
  update public.pre_registrations
  set center_id = v_default_center_id
  where center_id is null;

  update public.pre_inscriptions
  set center_id = v_default_center_id
  where center_id is null;

  -- 4. Update the RLS policies to be more robust
  -- Pre-registrations
  drop policy if exists pre_registrations_staff_read on public.pre_registrations;
  create policy pre_registrations_staff_read
    on public.pre_registrations
    for select
    to authenticated
    using (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer')
      and (
        center_id = public.get_my_center_id() 
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    );

  drop policy if exists pre_registrations_staff_manage on public.pre_registrations;
  create policy pre_registrations_staff_manage
    on public.pre_registrations
    for update
    to authenticated
    using (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary')
      and (
        center_id = public.get_my_center_id()
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    )
    with check (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary')
      and (
        center_id = public.get_my_center_id()
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    );

  -- Pre-inscriptions
  drop policy if exists pre_inscriptions_staff_read on public.pre_inscriptions;
  create policy pre_inscriptions_staff_read
    on public.pre_inscriptions
    for select
    to authenticated
    using (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer')
      and (
        center_id = public.get_my_center_id() 
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    );

  drop policy if exists pre_inscriptions_staff_manage on public.pre_inscriptions;
  create policy pre_inscriptions_staff_manage
    on public.pre_inscriptions
    for update
    to authenticated
    using (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary')
      and (
        center_id = public.get_my_center_id()
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    )
    with check (
      coalesce(public.get_my_role(), '') in ('admin', 'secretary')
      and (
        center_id = public.get_my_center_id()
        or (public.get_my_role() = 'admin' and center_id = public.get_default_center_id())
        or center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
      )
    );

end $$;

commit;
