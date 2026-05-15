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

alter table if exists public.profiles
  add column if not exists center_id uuid;

alter table if exists public.trainings
  add column if not exists center_id uuid;

alter table if exists public.pre_inscriptions
  add column if not exists center_id uuid;

create or replace function public.get_default_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.centers order by created_at asc limit 1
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
    alter table public.pre_inscriptions
      add constraint pre_inscriptions_center_id_fkey
      foreign key (center_id) references public.centers(id) on delete set null;
  exception
    when duplicate_object then null;
  end;
end $$;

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

drop policy if exists trainings_center_isolation on public.trainings;
create policy trainings_center_isolation
  on public.trainings
  as restrictive
  for all
  using (
    center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  )
  with check (
    center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

drop policy if exists pre_inscriptions_center_isolation on public.pre_inscriptions;
create policy pre_inscriptions_center_isolation
  on public.pre_inscriptions
  as restrictive
  for all
  using (
    center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  )
  with check (
    center_id = coalesce(public.get_my_center_id(), public.get_default_center_id())
  );

create or replace function public.get_public_formation_packs()
returns table (
  id uuid,
  name text,
  description text,
  duration text,
  price numeric,
  inscription_fee numeric,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.id,
    t.title as name,
    t.description,
    case
      when t.duration_value is null then null
      else concat(t.duration_value, ' ', coalesce(t.duration_unit, 'months'))
    end as duration,
    coalesce(t.tuition_fee, 0) as price,
    coalesce(t.registration_fee, 0) as inscription_fee,
    t.created_at
  from public.trainings t
  where t.is_active = true
    and t.center_id = public.get_default_center_id()
  order by t.created_at desc;
$$;

grant execute on function public.get_public_formation_packs() to anon, authenticated;
grant execute on function public.get_default_center_id() to anon, authenticated;

commit;
