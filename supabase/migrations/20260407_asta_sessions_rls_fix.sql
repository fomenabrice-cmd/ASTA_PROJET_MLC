-- Fix RLS and profile backfill for Sessions page
-- Date: 2026-04-07

-- 1) Backfill missing profiles for existing auth users
insert into public.profiles (id, full_name, email, phone, role, is_active)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)) as full_name,
  u.email,
  u.raw_user_meta_data ->> 'phone' as phone,
  coalesce(nullif(u.raw_user_meta_data ->> 'role', ''), 'student') as role,
  true
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- Optional hard role alignment for your admin account
update public.profiles
set role = 'admin', is_active = true, updated_at = timezone('utc', now())
where email = 'fomenabrice@gmail.com';

-- 2) Helper functions to avoid policy recursion
create or replace function public.is_my_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.students s
    where s.id = p_student_id
      and s.profile_id = auth.uid()
  );
$$;

create or replace function public.is_my_enrollment(p_enrollment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.students s on s.id = e.student_id
    where e.id = p_enrollment_id
      and s.profile_id = auth.uid()
  );
$$;

-- 3) Students policy (non fragile, no email matching)
drop policy if exists students_staff_read on public.students;
create policy students_staff_read on public.students
for select
using (
  public.is_admin()
  or public.is_secretary()
  or (public.is_student() and profile_id = auth.uid())
  or exists (
    select 1
    from public.enrollments e
    where e.student_id = students.id
      and public.can_access_session(e.session_id)
  )
);

-- Keep write policy explicit
drop policy if exists students_staff_write on public.students;
create policy students_staff_write on public.students
for all
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());

-- 4) Enrollments policy (avoid join back to students in policy body)
drop policy if exists enrollments_read_policy on public.enrollments;
create policy enrollments_read_policy on public.enrollments
for select
using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (public.is_student() and public.is_my_student(student_id))
);

drop policy if exists enrollments_write_policy on public.enrollments;
create policy enrollments_write_policy on public.enrollments
for all
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());

-- 5) Payments / Attendance aligned with helper funcs
drop policy if exists payments_read_policy on public.payments;
create policy payments_read_policy on public.payments
for select
using (
  public.is_admin()
  or public.is_secretary()
  or exists (
    select 1
    from public.enrollments e
    where e.id = payments.enrollment_id
      and public.can_access_session(e.session_id)
  )
  or (public.is_student() and public.is_my_student(student_id))
);

drop policy if exists payments_write_policy on public.payments;
create policy payments_write_policy on public.payments
for insert
with check (public.is_admin() or public.is_secretary());

drop policy if exists attendance_read_policy on public.attendance;
create policy attendance_read_policy on public.attendance
for select
using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (public.is_student() and public.is_my_enrollment(enrollment_id))
);

drop policy if exists attendance_write_policy on public.attendance;
create policy attendance_write_policy on public.attendance
for all
using (public.is_admin() or public.is_secretary() or public.can_access_session(session_id))
with check (public.is_admin() or public.is_secretary() or public.can_access_session(session_id));
