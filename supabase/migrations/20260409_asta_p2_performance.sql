-- P2 performance fix:
-- Add dashboard aggregate RPCs to avoid heavy client-side aggregation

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
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer') then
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
  if my_role is null or my_role not in ('admin', 'secretary', 'trainer') then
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

grant execute on function public.get_dashboard_monthly_revenue(int) to authenticated;
grant execute on function public.get_dashboard_top_trainings(int) to authenticated;
