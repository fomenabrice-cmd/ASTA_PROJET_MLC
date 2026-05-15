-- MESSAGING SYSTEM
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  chat_type text not null check (chat_type in ('global', 'session', 'private')),
  session_id uuid references public.sessions(id) on delete cascade,
  receiver_id uuid references public.profiles(id) on delete cascade,
  center_id uuid not null references public.centers(id),
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

-- Global Chat
create policy "messages_global_select" on public.messages for select using (center_id = public.get_my_center_id() AND chat_type = 'global');
create policy "messages_global_insert" on public.messages for insert with check (center_id = public.get_my_center_id() AND chat_type = 'global' AND sender_id = auth.uid());

-- Session Chat
create policy "messages_session_select" on public.messages for select using (chat_type = 'session' AND center_id = public.get_my_center_id() AND (public.is_admin() OR public.is_secretary() OR EXISTS (select 1 from public.enrollments e where e.session_id = public.messages.session_id AND e.student_id = public.get_my_profile_id())));
create policy "messages_session_insert" on public.messages for insert with check (chat_type = 'session' AND center_id = public.get_my_center_id() AND sender_id = auth.uid());

-- Private Chat
create policy "messages_private_select" on public.messages for select using (chat_type = 'private' AND center_id = public.get_my_center_id() AND (sender_id = auth.uid() OR receiver_id = auth.uid()));
create policy "messages_private_insert" on public.messages for insert with check (chat_type = 'private' AND center_id = public.get_my_center_id() AND sender_id = auth.uid());
