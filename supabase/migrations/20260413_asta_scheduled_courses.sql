begin;

-- Table for individual scheduled course occurrences
create table if not exists public.scheduled_courses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  course_date date not null,
  start_time time not null,
  end_time time not null,
  trainer_id uuid references public.profiles(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled', 'absent_trainer')),
  actual_start_time time,
  actual_end_time time,
  notes text,
  center_id uuid references public.centers(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Add course_id to attendance and staff_attendance to link them to specific occurrences
alter table public.attendance add column if not exists course_id uuid references public.scheduled_courses(id) on delete cascade;
alter table public.staff_attendance add column if not exists course_id uuid references public.scheduled_courses(id) on delete cascade;

-- Indices for performance
create index if not exists idx_scheduled_courses_session on public.scheduled_courses(session_id);
create index if not exists idx_scheduled_courses_date on public.scheduled_courses(course_date);
create index if not exists idx_attendance_course on public.attendance(course_id);
create index if not exists idx_staff_attendance_course on public.staff_attendance(course_id);

-- Enable RLS
alter table public.scheduled_courses enable row level security;

-- RLS Policies for scheduled_courses
drop policy if exists scheduled_courses_center_isolation on public.scheduled_courses;
create policy scheduled_courses_center_isolation
  on public.scheduled_courses
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists scheduled_courses_read_policy on public.scheduled_courses;
create policy scheduled_courses_read_policy on public.scheduled_courses for select using (
  public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student()
);

drop policy if exists scheduled_courses_write_policy on public.scheduled_courses;
create policy scheduled_courses_write_policy on public.scheduled_courses for all using (
  public.is_admin() or public.is_secretary()
) with check (
  public.is_admin() or public.is_secretary()
);

-- Trigger for updated_at
drop trigger if exists trg_scheduled_courses_updated_at on public.scheduled_courses;
create trigger trg_scheduled_courses_updated_at
before update on public.scheduled_courses
for each row execute function public.set_updated_at();

-- Trigger for center_id
drop trigger if exists trg_scheduled_courses_center_id on public.scheduled_courses;
create trigger trg_scheduled_courses_center_id
before insert on public.scheduled_courses
for each row execute function public.set_center_id();

commit;
