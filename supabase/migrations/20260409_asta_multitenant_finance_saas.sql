begin;

create extension if not exists pgcrypto;

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

insert into public.centers (name)
values ('ASTA Default Center')
on conflict (name) do nothing;

alter table public.profiles
  add column if not exists center_id uuid references public.centers(id);

-- Multi-tenant columns (idempotent)
alter table public.trainings add column if not exists center_id uuid references public.centers(id);
alter table public.sessions add column if not exists center_id uuid references public.centers(id);
alter table public.pre_registrations add column if not exists center_id uuid references public.centers(id);
alter table public.students add column if not exists center_id uuid references public.centers(id);
alter table public.enrollments add column if not exists center_id uuid references public.centers(id);
alter table public.payments add column if not exists center_id uuid references public.centers(id);
alter table public.attendance add column if not exists center_id uuid references public.centers(id);
alter table public.trainers add column if not exists center_id uuid references public.centers(id);
alter table public.session_trainers add column if not exists center_id uuid references public.centers(id);
alter table public.internships add column if not exists center_id uuid references public.centers(id);
alter table public.defenses add column if not exists center_id uuid references public.centers(id);
alter table public.certificates add column if not exists center_id uuid references public.centers(id);
alter table public.pedagogical_softwares add column if not exists center_id uuid references public.centers(id);
alter table public.pedagogical_software_steps add column if not exists center_id uuid references public.centers(id);
alter table public.training_softwares add column if not exists center_id uuid references public.centers(id);
alter table public.staff_attendance add column if not exists center_id uuid references public.centers(id);
alter table public.feedback_ratings add column if not exists center_id uuid references public.centers(id);

-- Finance (SaaS billing core)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  student_id uuid references public.students(id) on delete set null,
  total_amount numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  balance numeric(12,2) not null default 0,
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid', 'cancelled')),
  is_locked boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid,
  payload jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Extend existing payments table for validation/locking + invoice support
alter table public.payments add column if not exists invoice_id uuid references public.invoices(id) on delete set null;
alter table public.payments add column if not exists validated_by uuid references public.profiles(id) on delete set null;
alter table public.payments add column if not exists validated_at timestamptz;

alter table public.payments alter column enrollment_id drop not null;
alter table public.payments alter column student_id drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'payments_reference_source_check'
  ) then
    alter table public.payments
      add constraint payments_reference_source_check
      check (invoice_id is not null or enrollment_id is not null);
  end if;
end $$;

create index if not exists idx_profiles_center_id on public.profiles(center_id);
create index if not exists idx_students_center_id on public.students(center_id);
create index if not exists idx_enrollments_center_id on public.enrollments(center_id);
create index if not exists idx_payments_center_id on public.payments(center_id);
create index if not exists idx_invoices_center_id on public.invoices(center_id);
create index if not exists idx_invoice_items_center_id on public.invoice_items(center_id);
create index if not exists idx_invoice_items_invoice_id on public.invoice_items(invoice_id);
create index if not exists idx_audit_logs_center_id_created_at on public.audit_logs(center_id, created_at desc);

create or replace function public.get_my_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin_or_secretary()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_my_role(), '') in ('admin', 'secretary');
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

create or replace function public.set_invoice_item_total()
returns trigger
language plpgsql
as $$
begin
  new.total := coalesce(new.quantity, 0) * coalesce(new.unit_price, 0);
  return new;
end;
$$;

create or replace function public.update_invoice_balance()
returns trigger
language plpgsql
as $$
declare
  v_invoice_id uuid;
begin
  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);
  if v_invoice_id is null then
    return coalesce(new, old);
  end if;

  update public.invoices inv
  set
    amount_paid = coalesce((
      select sum(p.amount)
      from public.payments p
      where p.invoice_id = v_invoice_id
    ), 0),
    balance = greatest(inv.total_amount - coalesce((
      select sum(p.amount)
      from public.payments p
      where p.invoice_id = v_invoice_id
    ), 0), 0),
    status = case
      when inv.total_amount <= 0 then 'unpaid'
      when greatest(inv.total_amount - coalesce((
        select sum(p.amount)
        from public.payments p
        where p.invoice_id = v_invoice_id
      ), 0), 0) <= 0 then 'paid'
      when coalesce((
        select sum(p.amount)
        from public.payments p
        where p.invoice_id = v_invoice_id
      ), 0) > 0 then 'partial'
      else 'unpaid'
    end
  where inv.id = v_invoice_id;

  return coalesce(new, old);
end;
$$;

create or replace function public.prevent_locked_invoice_payments_mutation()
returns trigger
language plpgsql
as $$
declare
  v_locked boolean;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if old.validated_at is not null then
      raise exception 'Paiement valide: modification interdite';
    end if;

    if old.invoice_id is not null then
      select is_locked into v_locked
      from public.invoices
      where id = old.invoice_id;
      if coalesce(v_locked, false) then
        raise exception 'Facture verrouillee: modification paiement interdite';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' and new.invoice_id is not null then
    select is_locked into v_locked
    from public.invoices
    where id = new.invoice_id;
    if coalesce(v_locked, false) then
      raise exception 'Facture verrouillee: insertion paiement interdite';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create or replace function public.audit_log_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id uuid;
  v_center_id uuid;
  v_action text;
  v_payload jsonb;
begin
  if tg_op = 'INSERT' then
    v_record_id := new.id;
    v_center_id := new.center_id;
    v_action := 'insert';
    v_payload := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_record_id := new.id;
    v_center_id := new.center_id;
    v_action := 'update';
    v_payload := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  else
    v_record_id := old.id;
    v_center_id := old.center_id;
    v_action := 'delete';
    v_payload := to_jsonb(old);
  end if;

  insert into public.audit_logs(center_id, user_id, action, table_name, record_id, payload)
  values (coalesce(v_center_id, public.get_my_center_id()), auth.uid(), v_action, tg_table_name, v_record_id, v_payload);

  return coalesce(new, old);
end;
$$;

create or replace function public.export_center_data(center uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  return json_build_object(
    'students', coalesce((select json_agg(s) from public.students s where s.center_id = center), '[]'::json),
    'invoices', coalesce((select json_agg(i) from public.invoices i where i.center_id = center), '[]'::json),
    'payments', coalesce((select json_agg(p) from public.payments p where p.center_id = center), '[]'::json),
    'exported_at', timezone('utc', now())
  );
end;
$$;

-- Backfill center assignments
with default_center as (
  select id from public.centers order by created_at asc limit 1
)
update public.profiles p
set center_id = dc.id
from default_center dc
where p.center_id is null;

update public.trainings t
set center_id = coalesce(t.center_id, (select id from public.centers order by created_at asc limit 1));

update public.sessions s
set center_id = coalesce(s.center_id, t.center_id, (select id from public.centers order by created_at asc limit 1))
from public.trainings t
where s.training_id = t.id and s.center_id is null;

update public.students st
set center_id = coalesce(st.center_id, p.center_id, (select id from public.centers order by created_at asc limit 1))
from public.profiles p
where st.profile_id = p.id and st.center_id is null;

update public.enrollments e
set center_id = coalesce(e.center_id, s.center_id, st.center_id, t.center_id, (select id from public.centers order by created_at asc limit 1))
from public.sessions s
left join public.students st on st.id = e.student_id
left join public.trainings t on t.id = e.training_id
where e.session_id = s.id and e.center_id is null;

update public.payments p
set center_id = coalesce(p.center_id, e.center_id, i.center_id, (select id from public.centers order by created_at asc limit 1))
from public.enrollments e
left join public.invoices i on i.id = p.invoice_id
where p.center_id is null
  and (p.enrollment_id = e.id or p.invoice_id = i.id);

update public.pre_registrations pr
set center_id = coalesce(pr.center_id, s.center_id, t.center_id, (select id from public.centers order by created_at asc limit 1))
from public.sessions s
left join public.trainings t on t.id = pr.selected_training_id
where pr.center_id is null
  and (pr.selected_session_id = s.id or pr.selected_training_id = t.id);

update public.attendance a
set center_id = coalesce(a.center_id, e.center_id, s.center_id, (select id from public.centers order by created_at asc limit 1))
from public.enrollments e
left join public.sessions s on s.id = a.session_id
where a.center_id is null
  and (a.enrollment_id = e.id or a.session_id = s.id);

update public.trainers t
set center_id = coalesce(t.center_id, p.center_id, (select id from public.centers order by created_at asc limit 1))
from public.profiles p
where t.center_id is null and t.profile_id = p.id;

update public.session_trainers st
set center_id = coalesce(st.center_id, s.center_id, t.center_id, (select id from public.centers order by created_at asc limit 1))
from public.sessions s
left join public.trainers t on t.id = st.trainer_id
where st.center_id is null and st.session_id = s.id;

update public.internships i
set center_id = coalesce(i.center_id, st.center_id, s.center_id, (select id from public.centers order by created_at asc limit 1))
from public.students st
left join public.sessions s on s.id = i.session_id
where i.center_id is null and i.student_id = st.id;

update public.defenses d
set center_id = coalesce(d.center_id, st.center_id, s.center_id, (select id from public.centers order by created_at asc limit 1))
from public.students st
left join public.sessions s on s.id = d.session_id
where d.center_id is null and d.student_id = st.id;

update public.certificates c
set center_id = coalesce(c.center_id, st.center_id, s.center_id, (select id from public.centers order by created_at asc limit 1))
from public.students st
left join public.sessions s on s.id = c.session_id
where c.center_id is null and c.student_id = st.id;

update public.pedagogical_softwares ps
set center_id = coalesce(ps.center_id, (select id from public.centers order by created_at asc limit 1))
where ps.center_id is null;

update public.pedagogical_software_steps pss
set center_id = coalesce(pss.center_id, ps.center_id, (select id from public.centers order by created_at asc limit 1))
from public.pedagogical_softwares ps
where pss.center_id is null and pss.software_id = ps.id;

update public.training_softwares ts
set center_id = coalesce(ts.center_id, t.center_id, ps.center_id, (select id from public.centers order by created_at asc limit 1))
from public.trainings t
left join public.pedagogical_softwares ps on ps.id = ts.software_id
where ts.center_id is null and ts.training_id = t.id;

update public.staff_attendance sa
set center_id = coalesce(sa.center_id, p.center_id, tr.center_id, (select id from public.centers order by created_at asc limit 1))
from public.profiles p
left join public.trainers tr on tr.id = sa.trainer_id
where sa.center_id is null and (sa.profile_id = p.id or sa.trainer_id = tr.id);

update public.feedback_ratings fr
set center_id = coalesce(fr.center_id, p.center_id, (select id from public.centers order by created_at asc limit 1))
from public.profiles p
where fr.center_id is null and fr.created_by = p.id;

-- Default center for new inserts
drop trigger if exists trg_profiles_center_id on public.profiles;
create trigger trg_profiles_center_id
before insert on public.profiles
for each row execute function public.set_center_id();

drop trigger if exists trg_trainings_center_id on public.trainings;
create trigger trg_trainings_center_id before insert on public.trainings for each row execute function public.set_center_id();
drop trigger if exists trg_sessions_center_id on public.sessions;
create trigger trg_sessions_center_id before insert on public.sessions for each row execute function public.set_center_id();
drop trigger if exists trg_pre_registrations_center_id on public.pre_registrations;
create trigger trg_pre_registrations_center_id before insert on public.pre_registrations for each row execute function public.set_center_id();
drop trigger if exists trg_students_center_id on public.students;
create trigger trg_students_center_id before insert on public.students for each row execute function public.set_center_id();
drop trigger if exists trg_enrollments_center_id on public.enrollments;
create trigger trg_enrollments_center_id before insert on public.enrollments for each row execute function public.set_center_id();
drop trigger if exists trg_payments_center_id on public.payments;
create trigger trg_payments_center_id before insert on public.payments for each row execute function public.set_center_id();
drop trigger if exists trg_attendance_center_id on public.attendance;
create trigger trg_attendance_center_id before insert on public.attendance for each row execute function public.set_center_id();
drop trigger if exists trg_trainers_center_id on public.trainers;
create trigger trg_trainers_center_id before insert on public.trainers for each row execute function public.set_center_id();
drop trigger if exists trg_session_trainers_center_id on public.session_trainers;
create trigger trg_session_trainers_center_id before insert on public.session_trainers for each row execute function public.set_center_id();
drop trigger if exists trg_internships_center_id on public.internships;
create trigger trg_internships_center_id before insert on public.internships for each row execute function public.set_center_id();
drop trigger if exists trg_defenses_center_id on public.defenses;
create trigger trg_defenses_center_id before insert on public.defenses for each row execute function public.set_center_id();
drop trigger if exists trg_certificates_center_id on public.certificates;
create trigger trg_certificates_center_id before insert on public.certificates for each row execute function public.set_center_id();
drop trigger if exists trg_invoices_center_id on public.invoices;
create trigger trg_invoices_center_id before insert on public.invoices for each row execute function public.set_center_id();
drop trigger if exists trg_invoice_items_center_id on public.invoice_items;
create trigger trg_invoice_items_center_id before insert on public.invoice_items for each row execute function public.set_center_id();
drop trigger if exists trg_audit_logs_center_id on public.audit_logs;
create trigger trg_audit_logs_center_id before insert on public.audit_logs for each row execute function public.set_center_id();

drop trigger if exists trg_invoice_items_total on public.invoice_items;
create trigger trg_invoice_items_total
before insert or update on public.invoice_items
for each row execute function public.set_invoice_item_total();

drop trigger if exists trg_payments_update_invoice on public.payments;
create trigger trg_payments_update_invoice
after insert or update or delete on public.payments
for each row execute function public.update_invoice_balance();

drop trigger if exists trg_payments_prevent_locked_mutation on public.payments;
create trigger trg_payments_prevent_locked_mutation
before insert or update or delete on public.payments
for each row execute function public.prevent_locked_invoice_payments_mutation();

drop trigger if exists trg_audit_invoices on public.invoices;
create trigger trg_audit_invoices after insert or update or delete on public.invoices for each row execute function public.audit_log_write();
drop trigger if exists trg_audit_invoice_items on public.invoice_items;
create trigger trg_audit_invoice_items after insert or update or delete on public.invoice_items for each row execute function public.audit_log_write();
drop trigger if exists trg_audit_payments on public.payments;
create trigger trg_audit_payments after insert or update or delete on public.payments for each row execute function public.audit_log_write();

alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.audit_logs enable row level security;

-- Center isolation restrictive policies (enforce AND with role policies)
drop policy if exists profiles_center_isolation_select on public.profiles;
create policy profiles_center_isolation_select
  on public.profiles
  as restrictive
  for select
  using (center_id = public.get_my_center_id());

drop policy if exists profiles_center_isolation_modify on public.profiles;
create policy profiles_center_isolation_modify
  on public.profiles
  as restrictive
  for update
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

-- New finance/audit policies
drop policy if exists invoices_center_isolation on public.invoices;
create policy invoices_center_isolation
  on public.invoices
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists invoices_staff_manage on public.invoices;
create policy invoices_staff_manage
  on public.invoices
  for all
  using (public.is_admin_or_secretary())
  with check (public.is_admin_or_secretary());

drop policy if exists invoice_items_center_isolation on public.invoice_items;
create policy invoice_items_center_isolation
  on public.invoice_items
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists invoice_items_staff_manage on public.invoice_items;
create policy invoice_items_staff_manage
  on public.invoice_items
  for all
  using (public.is_admin_or_secretary())
  with check (public.is_admin_or_secretary());

drop policy if exists payments_center_isolation_restrictive on public.payments;
create policy payments_center_isolation_restrictive
  on public.payments
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists audit_logs_center_isolation on public.audit_logs;
create policy audit_logs_center_isolation
  on public.audit_logs
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read
  on public.audit_logs
  for select
  using (public.is_admin_or_secretary());

-- Restrictive center policies on existing business tables
drop policy if exists trainings_center_isolation on public.trainings;
create policy trainings_center_isolation
  on public.trainings
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists sessions_center_isolation on public.sessions;
create policy sessions_center_isolation
  on public.sessions
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pre_registrations_center_isolation on public.pre_registrations;
create policy pre_registrations_center_isolation
  on public.pre_registrations
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists students_center_isolation on public.students;
create policy students_center_isolation
  on public.students
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists enrollments_center_isolation on public.enrollments;
create policy enrollments_center_isolation
  on public.enrollments
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists payments_center_isolation on public.payments;
create policy payments_center_isolation
  on public.payments
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists attendance_center_isolation on public.attendance;
create policy attendance_center_isolation
  on public.attendance
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists trainers_center_isolation on public.trainers;
create policy trainers_center_isolation
  on public.trainers
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists session_trainers_center_isolation on public.session_trainers;
create policy session_trainers_center_isolation
  on public.session_trainers
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists internships_center_isolation on public.internships;
create policy internships_center_isolation
  on public.internships
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists defenses_center_isolation on public.defenses;
create policy defenses_center_isolation
  on public.defenses
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists certificates_center_isolation on public.certificates;
create policy certificates_center_isolation
  on public.certificates
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pedagogical_softwares_center_isolation on public.pedagogical_softwares;
create policy pedagogical_softwares_center_isolation
  on public.pedagogical_softwares
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pedagogical_software_steps_center_isolation on public.pedagogical_software_steps;
create policy pedagogical_software_steps_center_isolation
  on public.pedagogical_software_steps
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists training_softwares_center_isolation on public.training_softwares;
create policy training_softwares_center_isolation
  on public.training_softwares
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists staff_attendance_center_isolation on public.staff_attendance;
create policy staff_attendance_center_isolation
  on public.staff_attendance
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists feedback_ratings_center_isolation on public.feedback_ratings;
create policy feedback_ratings_center_isolation
  on public.feedback_ratings
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

commit;
