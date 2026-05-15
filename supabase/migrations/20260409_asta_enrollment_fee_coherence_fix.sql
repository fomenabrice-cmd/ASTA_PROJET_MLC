-- Enrollment fee coherence fix
-- Objective:
-- 1) Avoid registration shown as paid when registration fee is zero.
-- 2) Align enrollment fees with training defaults when missing.
-- 3) Recompute final_amount / balance_due / payment_status.

update public.enrollments e
set
  registration_fee = case
    when coalesce(e.registration_fee, 0) <= 0 then
      case
        when coalesce(t.registration_fee, 0) > 0 then t.registration_fee
        else 15000
      end
    else e.registration_fee
  end,
  tuition_fee = case
    when coalesce(e.tuition_fee, 0) <= 0 and coalesce(t.tuition_fee, 0) > 0 then t.tuition_fee
    else coalesce(e.tuition_fee, 0)
  end,
  updated_at = timezone('utc', now())
from public.trainings t
where e.training_id = t.id;

update public.enrollments
set
  final_amount = greatest(coalesce(registration_fee, 0) + coalesce(tuition_fee, 0) - coalesce(discount_amount, 0), 0),
  balance_due = greatest(
    greatest(coalesce(registration_fee, 0) + coalesce(tuition_fee, 0) - coalesce(discount_amount, 0), 0)
    - coalesce(amount_paid, 0),
    0
  ),
  payment_status = case
    when coalesce(amount_paid, 0) <= 0 then 'unpaid'
    when coalesce(amount_paid, 0) >= greatest(coalesce(registration_fee, 0) + coalesce(tuition_fee, 0) - coalesce(discount_amount, 0), 0) then 'paid'
    else 'partial'
  end,
  updated_at = timezone('utc', now());

