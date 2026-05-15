-- Attendance & Sync audit remediation
-- Date: 2026-04-09
-- Goal:
-- 1) Stabilize staff attendance schema for PostgREST embeds and upsert conflicts.
-- 2) Ensure RLS/policies are coherent for Admin/Secretary/Trainer usage.
-- 3) Backfill missing enrollment links so "Presences & sync" reflects real session data.
-- 4) Provide verification queries at the end.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- A) STAFF ATTENDANCE: schema hardening
-- ------------------------------------------------------------
create table if not exists public.staff_attendance (
  id uuid primary key default gen_random_uuid(),
  attendance_date date not null,
  profile_id uuid null,
  trainer_id uuid null,
  status text not null default 'present' check (status in ('present', 'absent', 'late', 'excused')),
  arrival_time time null,
  departure_time time null,
  observations text null,
  recorded_by uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (profile_id is not null or trainer_id is not null)
);

alter table public.staff_attendance
  add column if not exists attendance_date date,
  add column if not exists profile_id uuid,
  add column if not exists trainer_id uuid,
  add column if not exists status text,
  add column if not exists arrival_time time,
  add column if not exists departure_time time,
  add column if not exists observations text,
  add column if not exists recorded_by uuid,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

alter table public.staff_attendance
  alter column attendance_date set not null,
  alter column status set default 'present',
  alter column created_at set default timezone('utc', now()),
  alter column updated_at set default timezone('utc', now());

update public.staff_attendance
set status = 'present'
where status is null;

alter table public.staff_attendance
  drop constraint if exists staff_attendance_status_check;
alter table public.staff_attendance
  add constraint staff_attendance_status_check
  check (status in ('present', 'absent', 'late', 'excused'));

alter table public.staff_attendance
  drop constraint if exists staff_attendance_presence_target_check;
alter table public.staff_attendance
  add constraint staff_attendance_presence_target_check
  check (profile_id is not null or trainer_id is not null);

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'staff_attendance'
      and constraint_name = 'staff_attendance_profile_id_fkey'
  ) then
    alter table public.staff_attendance
      add constraint staff_attendance_profile_id_fkey
      foreign key (profile_id) references public.profiles(id) on delete cascade;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'staff_attendance'
      and constraint_name = 'staff_attendance_trainer_id_fkey'
  ) then
    alter table public.staff_attendance
      add constraint staff_attendance_trainer_id_fkey
      foreign key (trainer_id) references public.trainers(id) on delete cascade;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'staff_attendance'
      and constraint_name = 'staff_attendance_recorded_by_fkey'
  ) then
    alter table public.staff_attendance
      add constraint staff_attendance_recorded_by_fkey
      foreign key (recorded_by) references public.profiles(id) on delete set null;
  end if;
end $$;

drop index if exists public.ux_staff_attendance_unique;
create unique index if not exists ux_staff_attendance_unique_cols
  on public.staff_attendance (attendance_date, profile_id, trainer_id) nulls not distinct;

create index if not exists idx_staff_attendance_date on public.staff_attendance(attendance_date);
create index if not exists idx_staff_attendance_profile on public.staff_attendance(profile_id);
create index if not exists idx_staff_attendance_trainer on public.staff_attendance(trainer_id);

drop trigger if exists trg_staff_attendance_updated_at on public.staff_attendance;
create trigger trg_staff_attendance_updated_at
before update on public.staff_attendance
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- B) RLS + policies
-- ------------------------------------------------------------
alter table public.staff_attendance enable row level security;

drop policy if exists staff_attendance_read_policy on public.staff_attendance;
create policy staff_attendance_read_policy
on public.staff_attendance
for select
using (
  public.is_admin()
  or public.is_secretary()
  or public.is_trainer()
);

drop policy if exists staff_attendance_write_policy on public.staff_attendance;
create policy staff_attendance_write_policy
on public.staff_attendance
for all
using (
  public.is_admin()
  or public.is_secretary()
  or public.is_trainer()
)
with check (
  public.is_admin()
  or public.is_secretary()
  or public.is_trainer()
);

grant select, insert, update, delete on table public.staff_attendance to authenticated;

-- ------------------------------------------------------------
-- C) Data coherence backfills used by Presences & sync
-- ------------------------------------------------------------
-- C1) Ensure profiles exist for auth users (needed by get_my_role / policies)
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

-- C2) Normalize role aliases that can break attendance permissions
update public.profiles
set role = 'trainer',
    updated_at = timezone('utc', now())
where role = 'personnel';

-- C3) Build missing enrollments from accepted pre-registrations with session/training
insert into public.enrollments (
  student_id,
  training_id,
  session_id,
  enrollment_date,
  status,
  registration_fee,
  tuition_fee,
  discount_amount
)
select
  s.id,
  pr.selected_training_id,
  pr.selected_session_id,
  coalesce(pr.reviewed_at::date, current_date),
  'enrolled',
  coalesce(t.registration_fee, 0),
  coalesce(t.tuition_fee, 0),
  0
from public.pre_registrations pr
join public.students s
  on s.source_pre_registration_id = pr.id
left join public.trainings t
  on t.id = pr.selected_training_id
left join public.enrollments e
  on e.student_id = s.id
 and e.session_id = pr.selected_session_id
where pr.status = 'accepted'
  and pr.selected_session_id is not null
  and pr.selected_training_id is not null
  and e.id is null;

-- C4) One active enrollment per student/session (keep newest)
with ranked as (
  select
    e.id,
    row_number() over (
      partition by e.student_id, e.session_id
      order by e.created_at desc, e.id desc
    ) as rn
  from public.enrollments e
)
delete from public.enrollments e
using ranked r
where e.id = r.id
  and r.rn > 1;

-- ------------------------------------------------------------
-- D) Verification queries (run after migration)
-- ------------------------------------------------------------
-- 1) Should be 0:
-- select count(*) as staff_attendance_without_target
-- from public.staff_attendance
-- where profile_id is null and trainer_id is null;

-- 2) Should return rows with your active sessions and real student counts:
-- select
--   s.id,
--   s.name,
--   s.status,
--   count(e.id) as enrolled_students
-- from public.sessions s
-- left join public.enrollments e on e.session_id = s.id
-- group by s.id, s.name, s.status
-- order by s.created_at desc;

-- 3) Check day attendance visibility:
-- select
--   a.attendance_date,
--   a.status,
--   a.enrollment_id,
--   e.session_id
-- from public.attendance a
-- join public.enrollments e on e.id = a.enrollment_id
-- order by a.attendance_date desc, a.created_at desc
-- limit 100;

