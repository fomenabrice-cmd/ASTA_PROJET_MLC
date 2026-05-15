-- ASTA TRAINING CENTER - Supabase schema (idempotent)
create extension if not exists pgcrypto;

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- Insert a default center if none exists
insert into public.centers (name)
values ('ASTA Default Center')
on conflict (name) do nothing;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.get_my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.id from public.profiles p where p.id = auth.uid() limit 1;
$$;

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(p.role, '') from public.profiles p where p.id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.get_my_role() = 'admin'; $$;

create or replace function public.is_secretary()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.get_my_role() = 'secretary'; $$;

create or replace function public.is_trainer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.get_my_role() = 'trainer'; $$;

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.get_my_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid();
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role text not null default 'student' check (role in ('admin','secretary','trainer','student')),
  center_id uuid references public.centers(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trainings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique,
  description text,
  category text,
  duration_value integer,
  duration_unit text check (duration_unit in ('days','weeks','months')),
  registration_fee numeric(12,2) not null default 0,
  tuition_fee numeric(12,2) not null default 0,
  total_fee numeric(12,2) generated always as ((coalesce(registration_fee, 0) + coalesce(tuition_fee, 0))) stored,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings(id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  days_of_week text[],
  start_time time,
  end_time time,
  max_students integer not null default 15,
  location text,
  status text not null default 'draft' check (status in ('draft','open','ongoing','completed','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pre_registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text not null,
  gender text,
  date_of_birth date,
  address text,
  city text,
  neighborhood text,
  education_level text,
  profession text,
  selected_training_id uuid references public.trainings(id) on delete set null,
  selected_session_id uuid references public.sessions(id) on delete set null,
  motivation text,
  software_used jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text unique,
  full_name text not null,
  email text,
  phone text,
  gender text,
  date_of_birth date,
  address text,
  guardian_name text,
  guardian_phone text,
  emergency_contact text,
  education_level text,
  profession text,
  photo_url text,
  status text not null default 'active' check (status in ('active','completed','suspended','dropped')),
  center_id uuid references public.centers(id),
  source_pre_registration_id uuid references public.pre_registrations(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  training_id uuid references public.trainings(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  enrollment_date date not null default current_date,
  status text not null default 'enrolled' check (status in ('enrolled','in_progress','completed','cancelled')),
  registration_fee numeric(12,2) not null default 0,
  tuition_fee numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  final_amount numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  balance_due numeric(12,2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','partial','paid')),
  center_id uuid references public.centers(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  amount numeric(12,2) not null,
  payment_kind text not null default 'tuition' check (payment_kind in ('registration','tuition','other')),
  payment_date timestamptz not null default now(),
  payment_method text check (payment_method in ('cash','mobile_money','bank_transfer','card','other')),
  reference text,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  attendance_date date not null,
  status text not null default 'present' check (status in ('present','absent','late','excused')),
  note text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (enrollment_id, attendance_date)
);

create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  specialty text,
  bio text,
  hourly_rate numeric(12,2),
  percent_rate numeric(5,2),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.session_trainers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  trainer_id uuid not null references public.trainers(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (session_id, trainer_id)
);

create table if not exists public.internships (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  company_name text,
  supervisor_name text,
  supervisor_phone text,
  start_date date,
  end_date date,
  status text not null default 'planned' check (status in ('planned','ongoing','completed','cancelled')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.defenses (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  scheduled_date date,
  scheduled_time time,
  jury_members text[],
  ranking integer,
  result text check (result in ('pending','passed','failed','excellent','good','average')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  certificate_number text unique,
  issue_date date,
  status text not null default 'draft' check (status in ('draft','issued','revoked')),
  pdf_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS POLICIES
alter table public.students enable row level security;
alter table public.enrollments enable row level security;

-- MESSAGES
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  chat_type text not null check (chat_type in ('global', 'session', 'private')),
  session_id uuid references public.sessions(id) on delete cascade,
  receiver_id uuid references public.profiles(id) on delete cascade,
  center_id uuid not null references public.centers(id),
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

-- Global Chat
create policy "messages_global_select" on public.messages for select using (center_id = public.get_my_center_id() AND chat_type = 'global');
create policy "messages_global_insert" on public.messages for insert with check (center_id = public.get_my_center_id() AND chat_type = 'global' AND sender_id = auth.uid());

-- Session Chat
create policy "messages_session_select" on public.messages for select using (chat_type = 'session' AND center_id = public.get_my_center_id() AND (public.is_admin() OR public.is_secretary() OR EXISTS (select 1 from public.enrollments e where e.session_id = public.messages.session_id AND e.student_id = public.get_my_profile_id())));
create policy "messages_session_insert" on public.messages for insert with check (chat_type = 'session' AND center_id = public.get_my_center_id() AND sender_id = auth.uid());

-- Private Chat
create policy "messages_private_select" on public.messages for select using (chat_type = 'private' AND center_id = public.get_my_center_id() AND (sender_id = auth.uid() OR receiver_id = auth.uid()));
create policy "messages_private_insert" on public.messages for insert with check (chat_type = 'private' AND center_id = public.get_my_center_id() AND sender_id = auth.uid());

create or replace function public.get_my_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email from public.profiles where id = auth.uid();
$$;

-- STUDENTS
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

-- ENROLLMENTS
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
