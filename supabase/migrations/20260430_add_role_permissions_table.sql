begin;

-- Helper functions (idempotent)
create or replace function public.get_my_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid();
$$;

create or replace function public.set_center_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.center_id is null then
    new.center_id := public.get_my_center_id();
  end if;
  return new;
end;
$$;

create table if not exists public.app_role_permissions (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id),
  settings jsonb not null,
  updated_at timestamptz not null default now(),
  unique (center_id)
);

-- Ensure the unique constraint exists (in case table was created without it before)
do $$
begin
  if not exists (
    select 1 from pg_constraint 
    where conname = 'app_role_permissions_center_id_key' 
    or (contype = 'u' and conrelid = 'public.app_role_permissions'::regclass)
  ) then
    alter table public.app_role_permissions add constraint app_role_permissions_center_id_key unique (center_id);
  end if;
end $$;

-- Enable RLS
alter table public.app_role_permissions enable row level security;

-- Policies
create policy "app_role_permissions_center_isolation" on public.app_role_permissions
  for all using (center_id = public.get_my_center_id());

-- Trigger for center_id
drop trigger if exists tr_app_role_permissions_set_center on public.app_role_permissions;
create trigger tr_app_role_permissions_set_center 
  before insert on public.app_role_permissions
  for each row execute function public.set_center_id();

commit;
