-- P1 security fix:
-- 1) Protect dashboard/finance RPC with explicit role checks
-- 2) Expose totalStaff in dashboard metrics to avoid broad profiles read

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
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer') then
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
      'totalStaff', (select count(*) from public.profiles where role in ('admin', 'secretary', 'trainer') and is_active = true)
    )
  );
end;
$$;

create or replace function public.get_finance_overview()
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
  if my_role is null or my_role not in ('admin', 'secretary') then
    raise exception 'Permission refusee';
  end if;

  return (
    with totals as (
      select
        coalesce(sum(e.final_amount), 0)::numeric(12,2) as total_invoiced,
        coalesce(sum(e.amount_paid), 0)::numeric(12,2) as total_collected,
        coalesce(sum(e.balance_due), 0)::numeric(12,2) as total_balance_due,
        count(*) filter (where e.payment_status = 'paid')::int as paid_count,
        count(*) filter (where e.payment_status in ('partial', 'unpaid'))::int as pending_count
      from public.enrollments e
      where e.status <> 'cancelled'
    )
    select json_build_object(
      'totalInvoiced', total_invoiced,
      'totalCollected', total_collected,
      'totalBalanceDue', total_balance_due,
      'paidCount', paid_count,
      'pendingCount', pending_count
    )
    from totals
  );
end;
$$;

create or replace function public.get_finance_monthly_revenue(p_months int default 6)
returns table (
  month_key text,
  month_start date,
  income numeric(12,2),
  expenses numeric(12,2),
  net numeric(12,2)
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
  if my_role is null or my_role not in ('admin', 'secretary') then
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
    coalesce(i.income, 0)::numeric(12,2) as income,
    0::numeric(12,2) as expenses,
    coalesce(i.income, 0)::numeric(12,2) as net
  from months m
  left join income_by_month i on i.month_start = m.month_start
  order by m.month_start asc;
end;
$$;

create or replace function public.get_finance_recent_transactions(p_limit int default 20)
returns table (
  payment_id uuid,
  payment_date timestamptz,
  amount numeric(12,2),
  payment_method text,
  reference text,
  notes text,
  enrollment_id uuid,
  student_id uuid,
  student_name text,
  student_code text,
  training_title text,
  session_name text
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
  if my_role is null or my_role not in ('admin', 'secretary') then
    raise exception 'Permission refusee';
  end if;

  return query
  select
    p.id as payment_id,
    p.payment_date,
    p.amount::numeric(12,2),
    p.payment_method,
    p.reference,
    p.notes,
    p.enrollment_id,
    p.student_id,
    s.full_name as student_name,
    s.student_code,
    t.title as training_title,
    se.name as session_name
  from public.payments p
  join public.enrollments e on e.id = p.enrollment_id
  join public.students s on s.id = p.student_id
  left join public.trainings t on t.id = e.training_id
  left join public.sessions se on se.id = e.session_id
  order by p.payment_date desc
  limit greatest(p_limit, 1);
end;
$$;

grant execute on function public.get_dashboard_metrics() to authenticated;
grant execute on function public.get_finance_overview() to authenticated;
grant execute on function public.get_finance_monthly_revenue(int) to authenticated;
grant execute on function public.get_finance_recent_transactions(int) to authenticated;
