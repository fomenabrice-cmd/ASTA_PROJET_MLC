-- Migration: Create shop_courses table and security policies
-- Created at: 2026-04-11

create table if not exists public.shop_courses (
  id uuid primary key default gen_random_uuid(),
  center_id uuid references public.centers(id) on delete cascade,
  title text not null,
  slug text unique,
  short_description text,
  full_description text,
  price_fcfa numeric not null default 0,
  is_active boolean default true,
  is_visible_in_shop boolean default true,
  thumbnail_url text,
  category text,
  duration_label text,
  level_label text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Index for performance
create index if not exists idx_shop_courses_center_id on public.shop_courses(center_id);
create index if not exists idx_shop_courses_is_active_visible on public.shop_courses(is_active, is_visible_in_shop);

-- Trigger for updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_shop_courses_updated_at on public.shop_courses;
create trigger trg_shop_courses_updated_at
  before update on public.shop_courses
  for each row execute function public.handle_updated_at();

-- Trigger for center_id
drop trigger if exists trg_shop_courses_center_id on public.shop_courses;
create trigger trg_shop_courses_center_id
  before insert on public.shop_courses
  for each row execute function public.set_center_id();

-- RLS
alter table public.shop_courses enable row level security;

-- Policy: Admins can do everything for their center
drop policy if exists "Admins can manage shop courses" on public.shop_courses;
create policy "Admins can manage shop courses"
  on public.shop_courses
  for all
  to authenticated
  using (
    (select role from public.profiles where id = auth.uid()) = 'admin'
    and center_id = public.get_my_center_id()
  )
  with check (
    (select role from public.profiles where id = auth.uid()) = 'admin'
    and center_id = public.get_my_center_id()
  );

-- Policy: Everyone (authenticated or anon) can read active and visible courses
drop policy if exists "Anyone can view active shop courses" on public.shop_courses;
create policy "Anyone can view active shop courses"
  on public.shop_courses
  for select
  using (is_active = true and is_visible_in_shop = true);
