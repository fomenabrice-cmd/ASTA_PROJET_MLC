-- Users + Attendance real-data migration
-- Date: 2026-04-07

create table if not exists public.staff_attendance (
  id uuid primary key default gen_random_uuid(),
  attendance_date date not null,
  profile_id uuid references public.profiles(id) on delete cascade,
  trainer_id uuid references public.trainers(id) on delete cascade,
  status text not null default 'present' check (status in ('present', 'absent', 'late', 'excused')),
  arrival_time time,
  departure_time time,
  observations text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (profile_id is not null or trainer_id is not null)
);

create unique index if not exists ux_staff_attendance_unique
on public.staff_attendance(attendance_date, coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(trainer_id, '00000000-0000-0000-0000-000000000000'::uuid));

create index if not exists idx_staff_attendance_date on public.staff_attendance(attendance_date);

alter table public.staff_attendance enable row level security;

drop trigger if exists trg_staff_attendance_updated_at on public.staff_attendance;
create trigger trg_staff_attendance_updated_at
before update on public.staff_attendance
for each row execute function public.set_updated_at();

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
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());

-- backfill profile_id for students by email where possible
update public.students s
set profile_id = p.id,
    updated_at = timezone('utc', now())
from public.profiles p
where s.profile_id is null
  and s.email is not null
  and lower(s.email) = lower(p.email);
