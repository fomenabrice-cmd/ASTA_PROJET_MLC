begin;

create extension if not exists pgcrypto;

alter table if exists public.profiles
  add column if not exists center_id uuid;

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

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  center_id uuid,
  user_id uuid,
  type text not null check (
    type in (
      'preinscription_submitted',
      'preinscription_accepted',
      'preinscription_rejected',
      'payment_recorded',
      'invoice_generated',
      'student_created',
      'soutenance_scheduled'
    )
  ),
  title text not null,
  message text not null,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'whatsapp')),
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'centers') then
    begin
      alter table public.notifications
        add constraint notifications_center_id_fkey
        foreign key (center_id) references public.centers(id) on delete cascade;
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'profiles') then
    begin
      alter table public.notifications
        add constraint notifications_user_id_fkey
        foreign key (user_id) references public.profiles(id) on delete cascade;
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;

create index if not exists idx_notifications_center_id on public.notifications(center_id);
create index if not exists idx_notifications_user_id on public.notifications(user_id);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);
create index if not exists idx_notifications_is_read on public.notifications(is_read);

create or replace function public.set_notification_center_id()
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

drop trigger if exists trg_notifications_center_id on public.notifications;
create trigger trg_notifications_center_id
before insert on public.notifications
for each row execute function public.set_notification_center_id();

alter table public.notifications enable row level security;

drop policy if exists notifications_center_isolation on public.notifications;
create policy notifications_center_isolation
  on public.notifications
  as restrictive
  for all
  using (center_id = public.get_my_center_id())
  with check (center_id = public.get_my_center_id());

drop policy if exists notifications_user_visibility on public.notifications;
create policy notifications_user_visibility
  on public.notifications
  for select
  using (user_id is null or user_id = auth.uid());

drop policy if exists notifications_staff_create on public.notifications;
create policy notifications_staff_create
  on public.notifications
  for insert
  with check (coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer'));

drop policy if exists notifications_user_mark_read on public.notifications;
create policy notifications_user_mark_read
  on public.notifications
  for update
  using (
    (user_id is null or user_id = auth.uid())
    and coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer', 'student')
  )
  with check (
    (user_id is null or user_id = auth.uid())
    and center_id = public.get_my_center_id()
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notifications;
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;

commit;
