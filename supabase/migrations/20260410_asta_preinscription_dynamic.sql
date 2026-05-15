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

create table if not exists public.formation_packs (
  id uuid primary key default gen_random_uuid(),
  name text,
  description text,
  duration text,
  price numeric,
  inscription_fee numeric,
  created_at timestamptz default now()
);

create table if not exists public.pre_inscriptions (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  email text,
  phone text,
  status text,
  city text,
  district text,
  pack_id uuid references public.formation_packs(id) on delete set null,
  created_at timestamptz default now()
);

create index if not exists idx_pre_inscriptions_created_at on public.pre_inscriptions(created_at desc);
create index if not exists idx_pre_inscriptions_status on public.pre_inscriptions(status);
create index if not exists idx_pre_inscriptions_pack_id on public.pre_inscriptions(pack_id);

alter table public.formation_packs add column if not exists center_id uuid;
alter table public.pre_inscriptions add column if not exists center_id uuid;

do $$
begin
  begin
    alter table public.formation_packs
      add constraint formation_packs_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;

  begin
    alter table public.pre_inscriptions
      add constraint pre_inscriptions_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;
end $$;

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

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text from public.profiles where id = auth.uid()
$$;

create or replace function public.set_center_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.center_id is null then
    new.center_id := coalesce(public.get_my_center_id(), public.get_default_center_id());
  end if;
  return new;
end;
$$;

create index if not exists idx_formation_packs_center_id on public.formation_packs(center_id);
create index if not exists idx_pre_inscriptions_center_id on public.pre_inscriptions(center_id);

drop trigger if exists trg_formation_packs_center_id on public.formation_packs;
create trigger trg_formation_packs_center_id
before insert on public.formation_packs
for each row execute function public.set_center_id();

drop trigger if exists trg_pre_inscriptions_center_id on public.pre_inscriptions;
create trigger trg_pre_inscriptions_center_id
before insert on public.pre_inscriptions
for each row execute function public.set_center_id();

alter table public.formation_packs enable row level security;
alter table public.pre_inscriptions enable row level security;

drop policy if exists formation_packs_center_isolation on public.formation_packs;
create policy formation_packs_center_isolation
  on public.formation_packs
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pre_inscriptions_center_isolation on public.pre_inscriptions;
create policy pre_inscriptions_center_isolation
  on public.pre_inscriptions
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pre_inscriptions_public_insert on public.pre_inscriptions;
create policy pre_inscriptions_public_insert
  on public.pre_inscriptions
  for insert
  with check (true);

drop policy if exists pre_inscriptions_staff_read on public.pre_inscriptions;
create policy pre_inscriptions_staff_read
  on public.pre_inscriptions
  for select
  using (coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer'));

commit;
