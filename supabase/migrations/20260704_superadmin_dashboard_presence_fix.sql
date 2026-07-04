-- Allow superadmin profiles to pass dashboard/finance guards and support presence.

alter table if exists public.profiles
  add column if not exists last_seen_at timestamptz;

create or replace function public.is_admin_or_secretary()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'superadmin');
$$;

create or replace function public.get_dashboard_metrics()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  my_role text;
begin
  my_role := public.get_my_role();
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer', 'superadmin') then
    raise exception 'Permission refusee';
  end if;

  return (
    select json_build_object(
      'totalStudents', (select count(*) from public.students where status in ('active', 'completed', 'suspended')),
      'pendingPreRegistrations', (select count(*) from public.pre_registrations where status = 'pending'),
      'activeTrainings', (select count(*) from public.trainings where is_active),
      'openSessions', (select count(*) from public.sessions where status in ('open', 'ongoing')),
      'totalPayments', (select coalesce(sum(amount), 0) from public.payments),
      'globalBalanceDue', (select coalesce(sum(balance_due), 0) from public.enrollments where status <> 'cancelled'),
      'scheduledDefenses', (select count(*) from public.defenses where scheduled_date is not null),
      'issuedCertificates', (select count(*) from public.certificates where status = 'issued'),
      'totalStaff', (select count(*) from public.profiles where role in ('admin', 'secretary', 'trainer', 'superadmin') and is_active = true)
    )
  );
end;
$$;

create or replace function public.get_dashboard_monthly_revenue(p_months int default 6)
returns table (
  month_key text,
  month_start date,
  income numeric(12,2)
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  my_role text;
begin
  my_role := public.get_my_role();
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer', 'superadmin') then
    raise exception 'Permission refusee';
  end if;

  return query
  with months as (
    select
      generate_series(
        date_trunc('month', timezone('utc', now())) - ((greatest(p_months, 1) - 1) * interval '1 month'),
        date_trunc('month', timezone('utc', now())),
        interval '1 month'
      )::date as month_start
  ),
  income_by_month as (
    select
      date_trunc('month', p.payment_date)::date as month_start,
      coalesce(sum(p.amount), 0)::numeric(12,2) as income
    from public.payments p
    group by 1
  )
  select
    to_char(m.month_start, 'YYYY-MM') as month_key,
    m.month_start,
    coalesce(i.income, 0)::numeric(12,2) as income
  from months m
  left join income_by_month i on i.month_start = m.month_start
  order by m.month_start asc;
end;
$$;

create or replace function public.get_dashboard_top_trainings(p_limit int default 6)
returns table (
  training_id uuid,
  training_title text,
  students_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  my_role text;
begin
  my_role := public.get_my_role();
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer', 'superadmin') then
    raise exception 'Permission refusee';
  end if;

  return query
  select
    t.id as training_id,
    t.title as training_title,
    count(e.id)::bigint as students_count
  from public.trainings t
  left join public.enrollments e on e.training_id = t.id and e.status <> 'cancelled'
  group by t.id, t.title
  order by count(e.id) desc, t.title asc
  limit greatest(p_limit, 1);
end;
$$;

grant execute on function public.get_dashboard_metrics() to authenticated;
grant execute on function public.get_dashboard_monthly_revenue(int) to authenticated;
grant execute on function public.get_dashboard_top_trainings(int) to authenticated;
