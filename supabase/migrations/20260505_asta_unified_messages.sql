begin;

create extension if not exists pgcrypto;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  chat_type text not null check (chat_type in ('global', 'session', 'private')),
  session_id uuid references public.sessions(id) on delete cascade,
  receiver_id uuid references public.profiles(id) on delete cascade,
  center_id uuid not null references public.centers(id) on delete cascade,
  is_seen boolean not null default false,
  seen_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.messages
  add column if not exists session_id uuid references public.sessions(id) on delete cascade,
  add column if not exists receiver_id uuid references public.profiles(id) on delete cascade,
  add column if not exists center_id uuid references public.centers(id) on delete cascade,
  add column if not exists is_seen boolean not null default false,
  add column if not exists seen_at timestamptz;

create index if not exists idx_messages_center_chat_created_at
  on public.messages(center_id, chat_type, created_at desc);

create index if not exists idx_messages_private_thread
  on public.messages(chat_type, sender_id, receiver_id, created_at desc);

create index if not exists idx_messages_session_thread
  on public.messages(chat_type, session_id, created_at desc);

create or replace function public.can_access_session_chat(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when auth.uid() is null or p_session_id is null then false
      when coalesce(public.get_my_role(), '') in ('admin', 'secretary', 'trainer', 'superadmin') then true
      else exists (
        select 1
        from public.enrollments e
        join public.students s on s.id = e.student_id
        where e.session_id = p_session_id
          and s.profile_id = auth.uid()
      )
    end
$$;

alter table public.messages enable row level security;

drop policy if exists messages_global_select on public.messages;
create policy messages_global_select
  on public.messages
  for select
  using (
    center_id = public.get_my_center_id()
    and chat_type = 'global'
  );

drop policy if exists messages_global_insert on public.messages;
create policy messages_global_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_my_center_id()
    and chat_type = 'global'
    and sender_id = auth.uid()
  );

drop policy if exists messages_session_select on public.messages;
create policy messages_session_select
  on public.messages
  for select
  using (
    center_id = public.get_my_center_id()
    and chat_type = 'session'
    and public.can_access_session_chat(session_id)
  );

drop policy if exists messages_session_insert on public.messages;
create policy messages_session_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_my_center_id()
    and chat_type = 'session'
    and sender_id = auth.uid()
    and public.can_access_session_chat(session_id)
  );

drop policy if exists messages_private_select on public.messages;
create policy messages_private_select
  on public.messages
  for select
  using (
    center_id = public.get_my_center_id()
    and chat_type = 'private'
    and (sender_id = auth.uid() or receiver_id = auth.uid())
  );

drop policy if exists messages_private_insert on public.messages;
create policy messages_private_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_my_center_id()
    and chat_type = 'private'
    and sender_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      where p.id = receiver_id
        and p.center_id = public.get_my_center_id()
    )
  );

drop policy if exists messages_private_update_seen on public.messages;
create policy messages_private_update_seen
  on public.messages
  for update
  using (
    center_id = public.get_my_center_id()
    and chat_type = 'private'
    and receiver_id = auth.uid()
  )
  with check (
    center_id = public.get_my_center_id()
    and chat_type = 'private'
    and receiver_id = auth.uid()
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.messages;
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;

commit;
