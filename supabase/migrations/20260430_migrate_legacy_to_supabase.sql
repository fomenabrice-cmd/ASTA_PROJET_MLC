begin;

-- Helper functions (idempotent)
create or replace function public.get_my_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid();
$$;

create or replace function public.set_center_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.center_id is null then
    new.center_id := public.get_my_center_id();
  end if;
  return new;
end;
$$;

-- 1. Agencies Table
create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  name text not null,
  address text,
  phone text,
  email text,
  description text,
  available_slots integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. Internship Eligibility Table
create table if not exists public.internship_eligibility (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  student_id uuid not null references public.students(id) on delete cascade,
  approved_by_trainer boolean not null default false,
  approved_by_admin boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  trainer_comment text,
  admin_comment text,
  recommended_agency_id uuid references public.agencies(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (student_id)
);

-- 3. Defense Sessions Table
create table if not exists public.defense_sessions (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  name text not null,
  session_type text not null,
  start_date date,
  end_date date,
  description text,
  status text not null default 'draft' check (status in ('draft', 'planned', 'in_progress', 'completed', 'cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. Defense Days Table
create table if not exists public.defense_days (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  session_id uuid not null references public.defense_sessions(id) on delete cascade,
  defense_date date not null,
  max_candidates integer not null default 10,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (session_id, defense_date)
);

-- 5. Defense Candidates Table
create table if not exists public.defense_candidates (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  session_id uuid not null references public.defense_sessions(id) on delete cascade,
  defense_day_id uuid not null references public.defense_days(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  candidate_type text not null check (candidate_type in ('student', 'trainee')),
  rank_order integer not null,
  scheduled_time time,
  jury_president_id uuid references public.profiles(id) on delete set null,
  jury_member_1_id uuid references public.profiles(id) on delete set null,
  jury_member_2_id uuid references public.profiles(id) on delete set null,
  supervisor_id uuid references public.profiles(id) on delete set null,
  defense_status text not null default 'scheduled' check (defense_status in ('scheduled', 'confirmed', 'completed', 'absent', 'cancelled')),
  result_status text not null default 'pending' check (result_status in ('pending', 'passed', 'failed', 'excellent', 'good', 'average')),
  attestation_status text not null default 'pending',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- RLS Enablement
alter table public.agencies enable row level security;
alter table public.internship_eligibility enable row level security;
alter table public.defense_sessions enable row level security;
alter table public.defense_days enable row level security;
alter table public.defense_candidates enable row level security;

-- RLS Policies
-- General rule: Staff (Admin/Secretary) can see/manage everything in their center.
-- Students can see their own eligibility and defense schedule.

create policy "agencies_center_isolation" on public.agencies
  for all using (center_id = public.get_my_center_id());

create policy "internship_eligibility_center_isolation" on public.internship_eligibility
  for all using (center_id = public.get_my_center_id());

create policy "defense_sessions_center_isolation" on public.defense_sessions
  for all using (center_id = public.get_my_center_id());

create policy "defense_days_center_isolation" on public.defense_days
  for all using (center_id = public.get_my_center_id());

create policy "defense_candidates_center_isolation" on public.defense_candidates
  for all using (center_id = public.get_my_center_id());

-- Automatic center_id assignment triggers
create trigger tr_agencies_set_center before insert on public.agencies
  for each row execute function public.set_center_id();

create trigger tr_internship_eligibility_set_center before insert on public.internship_eligibility
  for each row execute function public.set_center_id();

create trigger tr_defense_sessions_set_center before insert on public.defense_sessions
  for each row execute function public.set_center_id();

create trigger tr_defense_days_set_center before insert on public.defense_days
  for each row execute function public.set_center_id();

create trigger tr_defense_candidates_set_center before insert on public.defense_candidates
  for each row execute function public.set_center_id();

commit;
