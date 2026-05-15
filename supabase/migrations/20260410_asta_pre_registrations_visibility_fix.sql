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

alter table if exists public.pre_registrations
  add column if not exists center_id uuid;

do $$
begin
  begin
    alter table public.pre_registrations
      add constraint pre_registrations_center_id_fkey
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

-- Backfill: rend visibles les anciens enregistrements qui avaient center_id NULL
update public.pre_registrations
set center_id = coalesce(center_id, public.get_default_center_id())
where center_id is null;

-- Securise aussi les profils sans center_id
update public.profiles
set center_id = coalesce(center_id, public.get_default_center_id())
where center_id is null;

create or replace function public.set_pre_registrations_center_id()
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

drop trigger if exists trg_pre_registrations_center_id on public.pre_registrations;
create trigger trg_pre_registrations_center_id
before insert on public.pre_registrations
for each row execute function public.set_pre_registrations_center_id();

alter table if exists public.pre_registrations enable row level security;

drop policy if exists pre_registrations_center_isolation on public.pre_registrations;
create policy pre_registrations_center_isolation
  on public.pre_registrations
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists pre_registrations_public_insert on public.pre_registrations;
create policy pre_registrations_public_insert
  on public.pre_registrations
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

drop policy if exists pre_registrations_staff_read on public.pre_registrations;
create policy pre_registrations_staff_read
  on public.pre_registrations
  for select
  to authenticated
  using (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer')
    and center_id = public.get_my_center_id()
  );

drop policy if exists pre_registrations_staff_manage on public.pre_registrations;
create policy pre_registrations_staff_manage
  on public.pre_registrations
  for update
  to authenticated
  using (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary')
    and center_id = public.get_my_center_id()
  )
  with check (
    coalesce(public.get_my_role(), '') in ('admin', 'secretary')
    and center_id = public.get_my_center_id()
  );

commit;

