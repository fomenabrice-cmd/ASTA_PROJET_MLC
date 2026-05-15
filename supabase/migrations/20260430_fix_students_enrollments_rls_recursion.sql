begin;

create or replace function public.get_my_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email from public.profiles where id = auth.uid();
$$;

drop policy if exists students_staff_read on public.students;
drop policy if exists students_staff_write on public.students;
drop policy if exists "students_select" on public.students;
drop policy if exists "students_insert" on public.students;
drop policy if exists "students_update" on public.students;
drop policy if exists "students_delete" on public.students;
drop policy if exists "students_center_isolation" on public.students;
drop policy if exists "Staff can view all students" on public.students;
drop policy if exists "Admins have full access on students" on public.students;
drop policy if exists "Students can view own record" on public.students;

drop policy if exists enrollments_read_policy on public.enrollments;
drop policy if exists enrollments_write_policy on public.enrollments;
drop policy if exists "enrollments_select" on public.enrollments;
drop policy if exists "enrollments_insert" on public.enrollments;
drop policy if exists "enrollments_update" on public.enrollments;
drop policy if exists "enrollments_delete" on public.enrollments;
drop policy if exists "enrollments_center_isolation" on public.enrollments;
drop policy if exists "Staff can view all enrollments" on public.enrollments;
drop policy if exists "Admins have full access on enrollments" on public.enrollments;
drop policy if exists "Students can view own enrollments" on public.enrollments;

create policy "students_select"
on public.students
for select
to authenticated
using (
  public.is_admin_or_secretary()
  or center_id = public.get_my_center_id()
  or (
    coalesce(public.get_my_role(), '') = 'student'
    and nullif(email, '') is not null
    and email = public.get_my_email()
  )
);

create policy "students_insert"
on public.students
for insert
to authenticated
with check (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

create policy "students_update"
on public.students
for update
to authenticated
using (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
)
with check (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

create policy "students_delete"
on public.students
for delete
to authenticated
using (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

create policy "enrollments_select"
on public.enrollments
for select
to authenticated
using (
  public.is_admin_or_secretary()
  or center_id = public.get_my_center_id()
  or (
    coalesce(public.get_my_role(), '') = 'student'
    and exists (
      select 1
      from public.students s
      where s.id = enrollments.student_id
        and nullif(s.email, '') is not null
        and s.email = public.get_my_email()
    )
  )
);

create policy "enrollments_insert"
on public.enrollments
for insert
to authenticated
with check (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

create policy "enrollments_update"
on public.enrollments
for update
to authenticated
using (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
)
with check (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

create policy "enrollments_delete"
on public.enrollments
for delete
to authenticated
using (
  public.is_admin_or_secretary()
  and center_id = public.get_my_center_id()
);

commit;
