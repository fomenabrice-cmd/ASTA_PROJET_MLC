begin;

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1) Scheduled courses must have a stable unique occurrence key
-- ------------------------------------------------------------
create unique index if not exists ux_scheduled_courses_session_date
  on public.scheduled_courses(session_id, course_date);

-- ------------------------------------------------------------
-- 2) Trainer course logs + chapter items + student progress
-- ------------------------------------------------------------
create table if not exists public.trainer_course_logs (
  id uuid primary key default gen_random_uuid(),
  center_id uuid references public.centers(id) on delete set null,
  session_id uuid not null references public.sessions(id) on delete cascade,
  pack_id uuid not null references public.trainings(id) on delete cascade,
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  course_date date not null,
  general_note text,
  status text not null default 'pending_validation' check (status in ('pending_validation', 'validated', 'rejected')),
  submitted_at timestamptz not null default timezone('utc', now()),
  validated_at timestamptz,
  validated_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.trainer_course_log_items (
  id uuid primary key default gen_random_uuid(),
  center_id uuid references public.centers(id) on delete set null,
  trainer_course_log_id uuid not null references public.trainer_course_logs(id) on delete cascade,
  pack_software_id uuid references public.pedagogical_softwares(id) on delete cascade,
  chapter_id uuid not null references public.pedagogical_software_steps(id) on delete cascade,
  chapter_title_snapshot text,
  software_name_snapshot text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.student_program_progress (
  id uuid primary key default gen_random_uuid(),
  center_id uuid references public.centers(id) on delete set null,
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  pack_id uuid not null references public.trainings(id) on delete cascade,
  chapter_id uuid not null references public.pedagogical_software_steps(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started', 'completed_validated')),
  validated_course_log_id uuid references public.trainer_course_logs(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.trainer_course_logs
  add column if not exists center_id uuid references public.centers(id) on delete set null,
  add column if not exists session_id uuid references public.sessions(id) on delete cascade,
  add column if not exists pack_id uuid references public.trainings(id) on delete cascade,
  add column if not exists trainer_id uuid references public.profiles(id) on delete cascade,
  add column if not exists course_date date,
  add column if not exists general_note text,
  add column if not exists status text default 'pending_validation',
  add column if not exists submitted_at timestamptz default timezone('utc', now()),
  add column if not exists validated_at timestamptz,
  add column if not exists validated_by uuid references public.profiles(id) on delete set null,
  add column if not exists rejection_reason text,
  add column if not exists created_at timestamptz default timezone('utc', now()),
  add column if not exists updated_at timestamptz default timezone('utc', now());

alter table public.trainer_course_log_items
  add column if not exists center_id uuid references public.centers(id) on delete set null,
  add column if not exists trainer_course_log_id uuid references public.trainer_course_logs(id) on delete cascade,
  add column if not exists pack_software_id uuid references public.pedagogical_softwares(id) on delete cascade,
  add column if not exists chapter_id uuid references public.pedagogical_software_steps(id) on delete cascade,
  add column if not exists chapter_title_snapshot text,
  add column if not exists software_name_snapshot text,
  add column if not exists created_at timestamptz default timezone('utc', now());

alter table public.student_program_progress
  add column if not exists center_id uuid references public.centers(id) on delete set null,
  add column if not exists student_id uuid references public.students(id) on delete cascade,
  add column if not exists session_id uuid references public.sessions(id) on delete cascade,
  add column if not exists pack_id uuid references public.trainings(id) on delete cascade,
  add column if not exists chapter_id uuid references public.pedagogical_software_steps(id) on delete cascade,
  add column if not exists status text default 'not_started',
  add column if not exists validated_course_log_id uuid references public.trainer_course_logs(id) on delete set null,
  add column if not exists validated_at timestamptz,
  add column if not exists created_at timestamptz default timezone('utc', now()),
  add column if not exists updated_at timestamptz default timezone('utc', now());

create unique index if not exists ux_trainer_course_log_items_log_chapter
  on public.trainer_course_log_items(trainer_course_log_id, chapter_id);

create unique index if not exists ux_student_program_progress_student_session_chapter
  on public.student_program_progress(student_id, session_id, chapter_id);

create index if not exists idx_trainer_course_logs_session_date
  on public.trainer_course_logs(session_id, course_date desc);

create index if not exists idx_trainer_course_logs_trainer
  on public.trainer_course_logs(trainer_id, submitted_at desc);

create index if not exists idx_trainer_course_logs_status
  on public.trainer_course_logs(status, submitted_at desc);

create index if not exists idx_trainer_course_log_items_log
  on public.trainer_course_log_items(trainer_course_log_id);

create index if not exists idx_student_program_progress_student
  on public.student_program_progress(student_id, session_id);

update public.trainer_course_logs tcl
set center_id = coalesce(
  tcl.center_id,
  s.center_id,
  p.center_id,
  public.get_effective_center_id()
)
from public.sessions s, public.profiles p
where tcl.session_id = s.id
  and p.id = tcl.trainer_id
  and tcl.center_id is null;

update public.trainer_course_log_items items
set center_id = coalesce(items.center_id, logs.center_id, public.get_effective_center_id())
from public.trainer_course_logs logs
where items.trainer_course_log_id = logs.id
  and items.center_id is null;

update public.student_program_progress spp
set center_id = coalesce(
  spp.center_id,
  s.center_id,
  st.center_id,
  public.get_effective_center_id()
)
from public.sessions s, public.students st
where spp.session_id = s.id
  and st.id = spp.student_id
  and spp.center_id is null;

drop trigger if exists trg_trainer_course_logs_updated_at on public.trainer_course_logs;
create trigger trg_trainer_course_logs_updated_at
before update on public.trainer_course_logs
for each row execute function public.set_updated_at();

drop trigger if exists trg_student_program_progress_updated_at on public.student_program_progress;
create trigger trg_student_program_progress_updated_at
before update on public.student_program_progress
for each row execute function public.set_updated_at();

drop trigger if exists trg_trainer_course_logs_center_id on public.trainer_course_logs;
create trigger trg_trainer_course_logs_center_id
before insert on public.trainer_course_logs
for each row execute function public.set_center_id();

drop trigger if exists trg_trainer_course_log_items_center_id on public.trainer_course_log_items;
create trigger trg_trainer_course_log_items_center_id
before insert on public.trainer_course_log_items
for each row execute function public.set_center_id();

drop trigger if exists trg_student_program_progress_center_id on public.student_program_progress;
create trigger trg_student_program_progress_center_id
before insert on public.student_program_progress
for each row execute function public.set_center_id();

-- ------------------------------------------------------------
-- 3) RLS hardening for the full pedagogy persistence flow
-- ------------------------------------------------------------
alter table public.trainer_course_logs enable row level security;
alter table public.trainer_course_log_items enable row level security;
alter table public.student_program_progress enable row level security;

drop policy if exists trainer_course_logs_center_isolation on public.trainer_course_logs;
create policy trainer_course_logs_center_isolation
  on public.trainer_course_logs
  as restrictive
  for all
  using (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id());

drop policy if exists trainer_course_log_items_center_isolation on public.trainer_course_log_items;
create policy trainer_course_log_items_center_isolation
  on public.trainer_course_log_items
  as restrictive
  for all
  using (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id());

drop policy if exists student_program_progress_center_isolation on public.student_program_progress;
create policy student_program_progress_center_isolation
  on public.student_program_progress
  as restrictive
  for all
  using (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_effective_center_id()) = public.get_effective_center_id());

drop policy if exists trainer_course_logs_read_policy on public.trainer_course_logs;
create policy trainer_course_logs_read_policy
  on public.trainer_course_logs
  for select
  using (
    public.is_admin()
    or public.is_secretary()
    or trainer_id = auth.uid()
  );

drop policy if exists trainer_course_logs_write_policy on public.trainer_course_logs;
create policy trainer_course_logs_write_policy
  on public.trainer_course_logs
  for all
  using (
    public.is_admin()
    or public.is_secretary()
    or trainer_id = auth.uid()
  )
  with check (
    public.is_admin()
    or public.is_secretary()
    or trainer_id = auth.uid()
  );

drop policy if exists trainer_course_log_items_read_policy on public.trainer_course_log_items;
create policy trainer_course_log_items_read_policy
  on public.trainer_course_log_items
  for select
  using (
    exists (
      select 1
      from public.trainer_course_logs logs
      where logs.id = trainer_course_log_items.trainer_course_log_id
        and (
          public.is_admin()
          or public.is_secretary()
          or logs.trainer_id = auth.uid()
        )
    )
  );

drop policy if exists trainer_course_log_items_write_policy on public.trainer_course_log_items;
create policy trainer_course_log_items_write_policy
  on public.trainer_course_log_items
  for all
  using (
    exists (
      select 1
      from public.trainer_course_logs logs
      where logs.id = trainer_course_log_items.trainer_course_log_id
        and (
          public.is_admin()
          or public.is_secretary()
          or logs.trainer_id = auth.uid()
        )
    )
  )
  with check (
    exists (
      select 1
      from public.trainer_course_logs logs
      where logs.id = trainer_course_log_items.trainer_course_log_id
        and (
          public.is_admin()
          or public.is_secretary()
          or logs.trainer_id = auth.uid()
        )
    )
  );

drop policy if exists student_program_progress_read_policy on public.student_program_progress;
create policy student_program_progress_read_policy
  on public.student_program_progress
  for select
  using (
    public.is_admin()
    or public.is_secretary()
    or public.is_trainer()
    or exists (
      select 1
      from public.students s
      where s.id = student_program_progress.student_id
        and s.profile_id = auth.uid()
    )
  );

drop policy if exists student_program_progress_write_policy on public.student_program_progress;
create policy student_program_progress_write_policy
  on public.student_program_progress
  for all
  using (public.is_admin() or public.is_secretary() or public.is_trainer())
  with check (public.is_admin() or public.is_secretary() or public.is_trainer());

commit;
