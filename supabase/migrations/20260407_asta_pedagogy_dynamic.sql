-- Pedagogy dynamic module migration
-- Date: 2026-04-07

alter table if exists public.trainings
  add column if not exists schedule_text text,
  add column if not exists days_of_week text[] not null default '{}';

create table if not exists public.pedagogical_softwares (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pedagogical_software_steps (
  id uuid primary key default gen_random_uuid(),
  software_id uuid not null references public.pedagogical_softwares(id) on delete cascade,
  step_order integer not null check (step_order > 0),
  title text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (software_id, step_order)
);

create table if not exists public.training_softwares (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings(id) on delete cascade,
  software_id uuid not null references public.pedagogical_softwares(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (training_id, software_id)
);

create index if not exists idx_pedagogical_softwares_name on public.pedagogical_softwares(name);
create index if not exists idx_pedagogical_steps_software_order on public.pedagogical_software_steps(software_id, step_order);
create index if not exists idx_training_softwares_training on public.training_softwares(training_id);
create index if not exists idx_training_softwares_software on public.training_softwares(software_id);

create or replace function public.ensure_pedagogical_software_slug()
returns trigger
language plpgsql
as $$
begin
  if new.slug is null or btrim(new.slug) = '' then
    new.slug := public.slugify(new.name);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pedagogical_softwares_slug on public.pedagogical_softwares;
create trigger trg_pedagogical_softwares_slug
before insert or update on public.pedagogical_softwares
for each row execute function public.ensure_pedagogical_software_slug();

drop trigger if exists trg_pedagogical_softwares_updated_at on public.pedagogical_softwares;
create trigger trg_pedagogical_softwares_updated_at
before update on public.pedagogical_softwares
for each row execute function public.set_updated_at();

drop trigger if exists trg_pedagogical_steps_updated_at on public.pedagogical_software_steps;
create trigger trg_pedagogical_steps_updated_at
before update on public.pedagogical_software_steps
for each row execute function public.set_updated_at();

alter table public.pedagogical_softwares enable row level security;
alter table public.pedagogical_software_steps enable row level security;
alter table public.training_softwares enable row level security;

drop policy if exists pedagogical_softwares_read_policy on public.pedagogical_softwares;
create policy pedagogical_softwares_read_policy
on public.pedagogical_softwares
for select
using (public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student());

drop policy if exists pedagogical_softwares_write_policy on public.pedagogical_softwares;
create policy pedagogical_softwares_write_policy
on public.pedagogical_softwares
for all
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());

drop policy if exists pedagogical_steps_read_policy on public.pedagogical_software_steps;
create policy pedagogical_steps_read_policy
on public.pedagogical_software_steps
for select
using (public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student());

drop policy if exists pedagogical_steps_write_policy on public.pedagogical_software_steps;
create policy pedagogical_steps_write_policy
on public.pedagogical_software_steps
for all
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());

drop policy if exists training_softwares_read_policy on public.training_softwares;
create policy training_softwares_read_policy
on public.training_softwares
for select
using (public.is_admin() or public.is_secretary() or public.is_trainer() or public.is_student());

drop policy if exists training_softwares_write_policy on public.training_softwares;
create policy training_softwares_write_policy
on public.training_softwares
for all
using (public.is_admin() or public.is_secretary())
with check (public.is_admin() or public.is_secretary());
