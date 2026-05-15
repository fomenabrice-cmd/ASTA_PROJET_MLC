begin;

create extension if not exists pgcrypto;

create or replace function public.get_default_center_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.centers order by created_at asc limit 1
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

-- Backfill profile center ids for student accounts that were linked later.
update public.profiles p
set center_id = coalesce(
  p.center_id,
  s.center_id,
  session_centers.center_id,
  public.get_default_center_id()
)
from public.students s
left join lateral (
  select sess.center_id
  from public.enrollments e
  join public.sessions sess on sess.id = e.session_id
  where e.student_id = s.id
    and sess.center_id is not null
  order by sess.start_date desc nulls last, sess.created_at desc nulls last
  limit 1
) as session_centers on true
where p.id = s.profile_id
  and p.center_id is null;

alter table public.messages enable row level security;

drop policy if exists messages_global_select on public.messages;
create policy messages_global_select
  on public.messages
  for select
  using (
    center_id = public.get_effective_center_id()
    and chat_type = 'global'
  );

drop policy if exists messages_global_insert on public.messages;
create policy messages_global_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_effective_center_id()
    and chat_type = 'global'
    and sender_id = auth.uid()
  );

drop policy if exists messages_session_select on public.messages;
create policy messages_session_select
  on public.messages
  for select
  using (
    center_id = public.get_effective_center_id()
    and chat_type = 'session'
    and public.can_access_session_chat(session_id)
  );

drop policy if exists messages_session_insert on public.messages;
create policy messages_session_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_effective_center_id()
    and chat_type = 'session'
    and sender_id = auth.uid()
    and public.can_access_session_chat(session_id)
  );

drop policy if exists messages_private_select on public.messages;
create policy messages_private_select
  on public.messages
  for select
  using (
    center_id = public.get_effective_center_id()
    and chat_type = 'private'
    and (sender_id = auth.uid() or receiver_id = auth.uid())
  );

drop policy if exists messages_private_insert on public.messages;
create policy messages_private_insert
  on public.messages
  for insert
  with check (
    center_id = public.get_effective_center_id()
    and chat_type = 'private'
    and sender_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      left join public.students s on s.profile_id = p.id
      left join lateral (
        select sess.center_id
        from public.enrollments e
        join public.sessions sess on sess.id = e.session_id
        where e.student_id = s.id
          and sess.center_id is not null
        order by sess.start_date desc nulls last, sess.created_at desc nulls last
        limit 1
      ) as session_centers on true
      where p.id = receiver_id
        and coalesce(
          p.center_id,
          s.center_id,
          session_centers.center_id,
          public.get_default_center_id()
        ) = public.get_effective_center_id()
    )
  );

drop policy if exists messages_private_update_seen on public.messages;
create policy messages_private_update_seen
  on public.messages
  for update
  using (
    center_id = public.get_effective_center_id()
    and chat_type = 'private'
    and receiver_id = auth.uid()
  )
  with check (
    center_id = public.get_effective_center_id()
    and chat_type = 'private'
    and receiver_id = auth.uid()
  );

commit;
