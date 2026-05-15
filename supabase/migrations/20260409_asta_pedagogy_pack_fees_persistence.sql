begin;

alter table public.trainings
  add column if not exists registration_fee numeric(12,2) not null default 0,
  add column if not exists tuition_fee numeric(12,2) not null default 0,
  add column if not exists total_fee numeric(12,2);

create or replace function public.set_training_total_fee()
returns trigger
language plpgsql
as $$
begin
  new.registration_fee := coalesce(new.registration_fee, 0);
  new.tuition_fee := coalesce(new.tuition_fee, 0);
  new.total_fee := coalesce(new.registration_fee, 0) + coalesce(new.tuition_fee, 0);
  return new;
end;
$$;

drop trigger if exists trg_set_training_total_fee on public.trainings;
create trigger trg_set_training_total_fee
before insert or update on public.trainings
for each row
execute function public.set_training_total_fee();

update public.trainings
set
  registration_fee = coalesce(registration_fee, 0),
  tuition_fee = coalesce(tuition_fee, 0),
  total_fee = coalesce(registration_fee, 0) + coalesce(tuition_fee, 0);

commit;
