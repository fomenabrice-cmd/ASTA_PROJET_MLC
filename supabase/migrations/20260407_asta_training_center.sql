create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.handle_new_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'phone',
    coalesce(new.raw_user_meta_data ->> 'role', 'student'),
    true
  )
  on conflict (id) do update
  set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone,
    role = excluded.role,
    is_active = true,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_profile();

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text unique,
  phone text,
  role text not null check (role in ('admin', 'secretary', 'trainer', 'student')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.trainings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique,
  description text,
  category text,
  duration_value integer,
  duration_unit text check (duration_unit in ('days', 'weeks', 'months')),
  registration_fee numeric(12,2) not null default 0,
  tuition_fee numeric(12,2) not null default 0,
  total_fee numeric(12,2) generated always as (coalesce(registration_fee, 0) + coalesce(tuition_fee, 0)) stored,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings(id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  days_of_week text[] not null default '{}',
  start_time time,
  end_time time,
  max_students integer not null default 15 check (max_students > 0),
  location text,
  status text not null default 'draft' check (status in ('draft', 'open', 'ongoing', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pre_registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text not null,
  gender text,
  date_of_birth date,
  address text,
  education_level text,
  profession text,
  selected_training_id uuid references public.trainings(id) on delete set null,
  selected_session_id uuid references public.sessions(id) on delete set null,
  motivation text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  submitted_at timestamptz not null default timezone('utc', now()),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text unique,
  profile_id uuid references public.profiles(id) on delete set null,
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
  status text not null default 'active' check (status in ('active', 'completed', 'suspended', 'dropped')),
  source_pre_registration_id uuid references public.pre_registrations(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  training_id uuid not null references public.trainings(id) on delete restrict,
  session_id uuid not null references public.sessions(id) on delete restrict,
  enrollment_date date not null default current_date,
  status text not null default 'enrolled' check (status in ('enrolled', 'in_progress', 'completed', 'cancelled')),
  registration_fee numeric(12,2) not null default 0,
  tuition_fee numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  final_amount numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  balance_due numeric(12,2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'partial', 'paid')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (student_id, session_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  payment_date timestamptz not null default timezone('utc', now()),
  payment_method text not null check (payment_method in ('cash', 'mobile_money', 'bank_transfer', 'card', 'other')),
  reference text,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  attendance_date date not null,
  status text not null default 'present' check (status in ('present', 'absent', 'late', 'excused')),
  note text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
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
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.session_trainers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  trainer_id uuid not null references public.trainers(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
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
  status text not null default 'planned' check (status in ('planned', 'ongoing', 'completed', 'cancelled')),
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.defenses (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  scheduled_date date,
  scheduled_time time,
  jury_members text[] not null default '{}',
  ranking integer,
  result text check (result in ('pending', 'passed', 'failed', 'excellent', 'good', 'average')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  certificate_number text unique,
  issue_date date,
  status text not null default 'draft' check (status in ('draft', 'issued', 'revoked')),
  pdf_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_trainings_active on public.trainings(is_active);
create index if not exists idx_sessions_training_status on public.sessions(training_id, status);
create index if not exists idx_prereg_status_submitted on public.pre_registrations(status, submitted_at desc);
create index if not exists idx_students_code on public.students(student_code);
create index if not exists idx_enrollments_session_status on public.enrollments(session_id, status);
create index if not exists idx_payments_enrollment_date on public.payments(enrollment_id, payment_date desc);
create index if not exists idx_attendance_session_date on public.attendance(session_id, attendance_date desc);
create index if not exists idx_internships_student on public.internships(student_id);
create index if not exists idx_defenses_session_date on public.defenses(session_id, scheduled_date);
create index if not exists idx_certificates_student on public.certificates(student_id);

create or replace function public.slugify(input text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(lower(coalesce(input, '')), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.ensure_training_slug()
returns trigger
language plpgsql
as $$
begin
  if new.slug is null or btrim(new.slug) = '' then
    new.slug := public.slugify(new.title);
  end if;
  return new;
end;
$$;

create or replace function public.generate_student_code()
returns trigger
language plpgsql
as $$
declare
  next_number integer;
begin
  if new.student_code is not null and btrim(new.student_code) <> '' then
    return new;
  end if;

  select count(*) + 1
  into next_number
  from public.students
  where date_part('year', created_at) = date_part('year', timezone('utc', now()));

  new.student_code := format('ASTA-%s-%s', to_char(timezone('utc', now()), 'YYYY'), lpad(next_number::text, 4, '0'));
  return new;
end;
$$;

create or replace function public.generate_certificate_number()
returns trigger
language plpgsql
as $$
declare
  next_number integer;
begin
  if new.certificate_number is not null and btrim(new.certificate_number) <> '' then
    return new;
  end if;

  select count(*) + 1
  into next_number
  from public.certificates
  where date_part('year', created_at) = date_part('year', timezone('utc', now()));

  new.certificate_number := format('CERT-ASTA-%s-%s', to_char(timezone('utc', now()), 'YYYY'), lpad(next_number::text, 4, '0'));
  return new;
end;
$$;

create or replace function public.sync_enrollment_amounts()
returns trigger
language plpgsql
as $$
begin
  new.final_amount := greatest(coalesce(new.registration_fee, 0) + coalesce(new.tuition_fee, 0) - coalesce(new.discount_amount, 0), 0);
  new.balance_due := greatest(new.final_amount - coalesce(new.amount_paid, 0), 0);
  new.payment_status := case
    when coalesce(new.amount_paid, 0) <= 0 then 'unpaid'
    when greatest(new.final_amount - coalesce(new.amount_paid, 0), 0) = 0 then 'paid'
    else 'partial'
  end;
  return new;
end;
$$;

create or replace function public.refresh_enrollment_payment_totals()
returns trigger
language plpgsql
as $$
declare
  target_enrollment uuid;
begin
  target_enrollment := coalesce(new.enrollment_id, old.enrollment_id);

  update public.enrollments
  set
    amount_paid = coalesce((
      select sum(amount)
      from public.payments
      where enrollment_id = target_enrollment
    ), 0),
    updated_at = timezone('utc', now())
  where id = target_enrollment;

  update public.enrollments
  set
    final_amount = greatest(coalesce(registration_fee, 0) + coalesce(tuition_fee, 0) - coalesce(discount_amount, 0), 0),
    balance_due = greatest(final_amount - amount_paid, 0),
    payment_status = case
      when amount_paid <= 0 then 'unpaid'
      when greatest(final_amount - amount_paid, 0) = 0 then 'paid'
      else 'partial'
    end
  where id = target_enrollment;

  return coalesce(new, old);
end;
$$;

create or replace function public.get_my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where id = auth.uid();
$$;

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.get_my_role() = 'admin';
$$;

create or replace function public.is_secretary()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.get_my_role() = 'secretary';
$$;

create or replace function public.is_trainer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.get_my_role() = 'trainer';
$$;

create or replace function public.is_student()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.get_my_role() = 'student';
$$;

create or replace function public.can_access_session(session_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or public.is_secretary()
    or exists (
      select 1
      from public.session_trainers st
      join public.trainers t on t.id = st.trainer_id
      where st.session_id = session_uuid
        and t.profile_id = auth.uid()
    );
$$;

create or replace function public.approve_pre_registration(
  p_pre_registration_id uuid,
  p_review_note text default null,
  p_create_student boolean default true,
  p_create_enrollment boolean default true
)
returns table(student_id uuid, enrollment_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  prereg public.pre_registrations%rowtype;
  created_student_id uuid;
  created_enrollment_id uuid;
  target_training public.trainings%rowtype;
begin
  if not (public.is_admin() or public.is_secretary()) then
    raise exception 'Permission refusee';
  end if;

  select *
  into prereg
  from public.pre_registrations
  where id = p_pre_registration_id
  for update;

  if prereg.id is null then
    raise exception 'Pre-inscription introuvable';
  end if;

  if prereg.selected_training_id is not null then
    select * into target_training from public.trainings where id = prereg.selected_training_id;
  end if;

  update public.pre_registrations
  set
    status = 'accepted',
    reviewed_at = timezone('utc', now()),
    reviewed_by = auth.uid(),
    review_note = p_review_note,
    updated_at = timezone('utc', now())
  where id = prereg.id;

  if p_create_student then
    insert into public.students (
      full_name,
      email,
      phone,
      gender,
      date_of_birth,
      address,
      education_level,
      profession,
      source_pre_registration_id
    )
    values (
      prereg.full_name,
      prereg.email,
      prereg.phone,
      prereg.gender,
      prereg.date_of_birth,
      prereg.address,
      prereg.education_level,
      prereg.profession,
      prereg.id
    )
    on conflict do nothing
    returning id into created_student_id;

    if created_student_id is null then
      select id
      into created_student_id
      from public.students
      where source_pre_registration_id = prereg.id
      order by created_at asc
      limit 1;
    end if;
  end if;

  if p_create_enrollment and created_student_id is not null and prereg.selected_training_id is not null and prereg.selected_session_id is not null then
    insert into public.enrollments (
      student_id,
      training_id,
      session_id,
      registration_fee,
      tuition_fee,
      final_amount,
      balance_due
    )
    values (
      created_student_id,
      prereg.selected_training_id,
      prereg.selected_session_id,
      coalesce(target_training.registration_fee, 0),
      coalesce(target_training.tuition_fee, 0),
      greatest(coalesce(target_training.registration_fee, 0) + coalesce(target_training.tuition_fee, 0), 0),
      greatest(coalesce(target_training.registration_fee, 0) + coalesce(target_training.tuition_fee, 0), 0)
    )
    on conflict (student_id, session_id) do update
      set training_id = excluded.training_id
    returning id into created_enrollment_id;
  end if;

  return query select created_student_id, created_enrollment_id;
end;
$$;

create or replace function public.reject_pre_registration(
  p_pre_registration_id uuid,
  p_review_note text default null
)
returns public.pre_registrations
language plpgsql
security definer
set search_path = public
as $$
declare
  result_row public.pre_registrations;
begin
  if not (public.is_admin() or public.is_secretary()) then
    raise exception 'Permission refusee';
  end if;

  update public.pre_registrations
  set
    status = 'rejected',
    reviewed_at = timezone('utc', now()),
    reviewed_by = auth.uid(),
    review_note = p_review_note,
    updated_at = timezone('utc', now())
  where id = p_pre_registration_id
  returning * into result_row;

  if result_row.id is null then
    raise exception 'Pre-inscription introuvable';
  end if;

  return result_row;
end;
$$;

create or replace function public.record_payment(
  p_enrollment_id uuid,
  p_amount numeric,
  p_payment_method text,
  p_reference text default null,
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.enrollments%rowtype;
  payment_row public.payments;
begin
  if not (public.is_admin() or public.is_secretary()) then
    raise exception 'Permission refusee';
  end if;

  select * into target from public.enrollments where id = p_enrollment_id;
  if target.id is null then
    raise exception 'Inscription introuvable';
  end if;

  insert into public.payments (
    enrollment_id,
    student_id,
    amount,
    payment_method,
    reference,
    notes,
    recorded_by
  )
  values (
    target.id,
    target.student_id,
    p_amount,
    p_payment_method,
    p_reference,
    p_notes,
    auth.uid()
  )
  returning * into payment_row;

  return payment_row;
end;
$$;

create or replace function public.get_dashboard_metrics()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'totalStudents', (select count(*) from public.students),
    'pendingPreRegistrations', (select count(*) from public.pre_registrations where status = 'pending'),
    'activeTrainings', (select count(*) from public.trainings where is_active),
    'openSessions', (select count(*) from public.sessions where status = 'open'),
    'totalPayments', (select coalesce(sum(amount), 0) from public.payments),
    'globalBalanceDue', (select coalesce(sum(balance_due), 0) from public.enrollments where status <> 'cancelled'),
    'scheduledDefenses', (select count(*) from public.defenses where scheduled_date is not null),
    'issuedCertificates', (select count(*) from public.certificates where status = 'issued')
  );
$$;

drop trigger if exists trg_trainings_slug on public.trainings;
create trigger trg_trainings_slug
before insert or update on public.trainings
for each row execute function public.ensure_training_slug();

drop trigger if exists trg_students_code on public.students;
create trigger trg_students_code
before insert on public.students
for each row execute function public.generate_student_code();

drop trigger if exists trg_certificates_code on public.certificates;
create trigger trg_certificates_code
before insert on public.certificates
for each row execute function public.generate_certificate_number();

drop trigger if exists trg_enrollments_amounts on public.enrollments;
create trigger trg_enrollments_amounts
before insert or update on public.enrollments
for each row execute function public.sync_enrollment_amounts();

drop trigger if exists trg_payments_refresh_enrollment on public.payments;
create trigger trg_payments_refresh_enrollment
after insert or update or delete on public.payments
for each row execute function public.refresh_enrollment_payment_totals();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_trainings_updated_at on public.trainings;
create trigger trg_trainings_updated_at before update on public.trainings for each row execute function public.set_updated_at();
drop trigger if exists trg_sessions_updated_at on public.sessions;
create trigger trg_sessions_updated_at before update on public.sessions for each row execute function public.set_updated_at();
drop trigger if exists trg_pre_registrations_updated_at on public.pre_registrations;
create trigger trg_pre_registrations_updated_at before update on public.pre_registrations for each row execute function public.set_updated_at();
drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at before update on public.students for each row execute function public.set_updated_at();
drop trigger if exists trg_enrollments_updated_at on public.enrollments;
create trigger trg_enrollments_updated_at before update on public.enrollments for each row execute function public.set_updated_at();
drop trigger if exists trg_trainers_updated_at on public.trainers;
create trigger trg_trainers_updated_at before update on public.trainers for each row execute function public.set_updated_at();
drop trigger if exists trg_internships_updated_at on public.internships;
create trigger trg_internships_updated_at before update on public.internships for each row execute function public.set_updated_at();
drop trigger if exists trg_defenses_updated_at on public.defenses;
create trigger trg_defenses_updated_at before update on public.defenses for each row execute function public.set_updated_at();
drop trigger if exists trg_certificates_updated_at on public.certificates;
create trigger trg_certificates_updated_at before update on public.certificates for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.trainings enable row level security;
alter table public.sessions enable row level security;
alter table public.pre_registrations enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.trainers enable row level security;
alter table public.session_trainers enable row level security;
alter table public.internships enable row level security;
alter table public.defenses enable row level security;
alter table public.certificates enable row level security;

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles for select using (id = auth.uid());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists trainings_read_staff on public.trainings;
create policy trainings_read_staff on public.trainings for select using (public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student());
drop policy if exists trainings_write_admin on public.trainings;
create policy trainings_write_admin on public.trainings for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists sessions_read_policy on public.sessions;
create policy sessions_read_policy on public.sessions for select using (public.is_admin() or public.is_secretary() or public.is_student() or public.can_access_session(id));
drop policy if exists sessions_write_policy on public.sessions;
create policy sessions_write_policy on public.sessions for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists prereg_public_insert on public.pre_registrations;
create policy prereg_public_insert on public.pre_registrations for insert with check (true);
drop policy if exists prereg_staff_read on public.pre_registrations;
create policy prereg_staff_read on public.pre_registrations for select using (public.is_admin() or public.is_secretary());
drop policy if exists prereg_staff_write on public.pre_registrations;
create policy prereg_staff_write on public.pre_registrations for update using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists students_staff_read on public.students;
create policy students_staff_read on public.students for select using (
  public.is_admin()
  or public.is_secretary()
  or exists (
    select 1 from public.enrollments e where e.student_id = students.id and public.can_access_session(e.session_id)
  )
  or (
    public.is_student()
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.email = students.email
    )
  )
);
drop policy if exists students_staff_write on public.students;
create policy students_staff_write on public.students for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists enrollments_read_policy on public.enrollments;
create policy enrollments_read_policy on public.enrollments for select using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (
    public.is_student()
    and exists (
      select 1
      from public.students s
      join public.profiles p on p.email = s.email
      where s.id = enrollments.student_id and p.id = auth.uid()
    )
  )
);
drop policy if exists enrollments_write_policy on public.enrollments;
create policy enrollments_write_policy on public.enrollments for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists payments_read_policy on public.payments;
create policy payments_read_policy on public.payments for select using (
  public.is_admin()
  or public.is_secretary()
  or exists (
    select 1 from public.enrollments e where e.id = payments.enrollment_id and public.can_access_session(e.session_id)
  )
  or (
    public.is_student()
    and exists (
      select 1
      from public.students s
      join public.profiles p on p.email = s.email
      where s.id = payments.student_id and p.id = auth.uid()
    )
  )
);
drop policy if exists payments_write_policy on public.payments;
create policy payments_write_policy on public.payments for insert with check (public.is_admin() or public.is_secretary());

drop policy if exists attendance_read_policy on public.attendance;
create policy attendance_read_policy on public.attendance for select using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (
    public.is_student()
    and exists (
      select 1
      from public.enrollments e
      join public.students s on s.id = e.student_id
      join public.profiles p on p.email = s.email
      where e.id = attendance.enrollment_id and p.id = auth.uid()
    )
  )
);
drop policy if exists attendance_write_policy on public.attendance;
create policy attendance_write_policy on public.attendance for all using (public.is_admin() or public.is_secretary() or public.can_access_session(session_id)) with check (public.is_admin() or public.is_secretary() or public.can_access_session(session_id));

drop policy if exists trainers_read_policy on public.trainers;
create policy trainers_read_policy on public.trainers for select using (public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student());
drop policy if exists trainers_write_policy on public.trainers;
create policy trainers_write_policy on public.trainers for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists session_trainers_read_policy on public.session_trainers;
create policy session_trainers_read_policy on public.session_trainers for select using (public.is_admin() or public.is_secretary() or public.can_access_session(session_id));
drop policy if exists session_trainers_write_policy on public.session_trainers;
create policy session_trainers_write_policy on public.session_trainers for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists internships_read_policy on public.internships;
create policy internships_read_policy on public.internships for select using (
  public.is_admin()
  or public.is_secretary()
  or exists (
    select 1 from public.enrollments e where e.student_id = internships.student_id and public.can_access_session(e.session_id)
  )
  or (
    public.is_student()
    and exists (
      select 1
      from public.students s
      join public.profiles p on p.email = s.email
      where s.id = internships.student_id and p.id = auth.uid()
    )
  )
);
drop policy if exists internships_write_policy on public.internships;
create policy internships_write_policy on public.internships for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists defenses_read_policy on public.defenses;
create policy defenses_read_policy on public.defenses for select using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (
    public.is_student()
    and exists (
      select 1
      from public.students s
      join public.profiles p on p.email = s.email
      where s.id = defenses.student_id and p.id = auth.uid()
    )
  )
);
drop policy if exists defenses_write_policy on public.defenses;
create policy defenses_write_policy on public.defenses for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());

drop policy if exists certificates_read_policy on public.certificates;
create policy certificates_read_policy on public.certificates for select using (
  public.is_admin()
  or public.is_secretary()
  or public.can_access_session(session_id)
  or (
    public.is_student()
    and exists (
      select 1
      from public.students s
      join public.profiles p on p.email = s.email
      where s.id = certificates.student_id and p.id = auth.uid()
    )
  )
);
drop policy if exists certificates_write_policy on public.certificates;
create policy certificates_write_policy on public.certificates for all using (public.is_admin() or public.is_secretary()) with check (public.is_admin() or public.is_secretary());
