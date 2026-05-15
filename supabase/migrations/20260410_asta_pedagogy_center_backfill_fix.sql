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

alter table if exists public.profiles add column if not exists center_id uuid;
alter table if exists public.trainings add column if not exists center_id uuid;
alter table if exists public.pedagogical_softwares add column if not exists center_id uuid;
alter table if exists public.pedagogical_software_steps add column if not exists center_id uuid;
alter table if exists public.training_softwares add column if not exists center_id uuid;

create or replace function public.get_default_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.centers order by created_at asc limit 1
$$;

create or replace function public.get_my_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid()
$$;

create or replace function public.get_effective_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_my_center_id(), public.get_default_center_id())
$$;

do $$
begin
  begin
    alter table public.profiles
      add constraint profiles_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;

  begin
    alter table public.trainings
      add constraint trainings_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;

  begin
    alter table public.pedagogical_softwares
      add constraint pedagogical_softwares_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;

  begin
    alter table public.pedagogical_software_steps
      add constraint pedagogical_software_steps_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;

  begin
    alter table public.training_softwares
      add constraint training_softwares_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;
end $$;

-- Backfill center_id for existing data
update public.profiles
set center_id = public.get_default_center_id()
where center_id is null;

update public.trainings
set center_id = public.get_default_center_id()
where center_id is null;

update public.pedagogical_softwares
set center_id = public.get_default_center_id()
where center_id is null;

update public.pedagogical_software_steps s
set center_id = coalesce(s.center_id, ps.center_id, public.get_default_center_id())
from public.pedagogical_softwares ps
where s.software_id = ps.id
  and s.center_id is null;

update public.training_softwares ts
set center_id = coalesce(
  ts.center_id,
  (select t.center_id from public.trainings t where t.id = ts.training_id),
  (select ps.center_id from public.pedagogical_softwares ps where ps.id = ts.software_id),
  public.get_default_center_id()
)
where ts.center_id is null;

-- RLS safety for pedagogy tables
alter table public.trainings enable row level security;
alter table public.pedagogical_softwares enable row level security;
alter table public.pedagogical_software_steps enable row level security;
alter table public.training_softwares enable row level security;

drop policy if exists trainings_center_isolation on public.trainings;
create policy trainings_center_isolation
  on public.trainings
  as restrictive
  for all
  using (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id());

drop policy if exists pedagogical_softwares_center_isolation on public.pedagogical_softwares;
create policy pedagogical_softwares_center_isolation
  on public.pedagogical_softwares
  as restrictive
  for all
  using (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id());

drop policy if exists pedagogical_software_steps_center_isolation on public.pedagogical_software_steps;
create policy pedagogical_software_steps_center_isolation
  on public.pedagogical_software_steps
  as restrictive
  for all
  using (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id());

drop policy if exists training_softwares_center_isolation on public.training_softwares;
create policy training_softwares_center_isolation
  on public.training_softwares
  as restrictive
  for all
  using (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id())
  with check (coalesce(center_id, public.get_default_center_id()) = public.get_effective_center_id());

commit;
