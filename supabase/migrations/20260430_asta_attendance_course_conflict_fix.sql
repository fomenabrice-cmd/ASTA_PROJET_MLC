-- Ensure attendance uniqueness accounts for course occurrences on the same day.

alter table if exists public.attendance
  drop constraint if exists attendance_enrollment_id_attendance_date_key;

drop index if exists public.ux_attendance_unique_course;

create unique index if not exists ux_attendance_unique_course
  on public.attendance (enrollment_id, attendance_date, course_id) nulls not distinct;
