begin;

create extension if not exists pgcrypto;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  center_id uuid,
  user_id uuid,
  type text not null,
  title text not null,
  message text not null,
  channel text default 'in_app',
  is_read boolean default false,
  metadata jsonb default '{}'::jsonb,
  created_at timestamp default now()
);

create or replace function public.push_pre_registration_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_center_id uuid;
  v_type text;
  v_title text;
  v_message text;
begin
  v_center_id := coalesce(new.center_id, public.get_default_center_id());

  if tg_op = 'INSERT' then
    v_type := 'preinscription_submitted';
    v_title := 'Nouvelle pre-inscription';
    v_message := format('Une nouvelle candidature a ete soumise par %s.', coalesce(new.full_name, 'Candidat'));
  elsif tg_op = 'UPDATE' and coalesce(old.status, '') <> coalesce(new.status, '') then
    if new.status = 'accepted' then
      v_type := 'preinscription_accepted';
      v_title := 'Pre-inscription acceptee';
      v_message := format('Le dossier de %s a ete accepte.', coalesce(new.full_name, 'Candidat'));
    elsif new.status = 'rejected' then
      v_type := 'preinscription_rejected';
      v_title := 'Pre-inscription rejetee';
      v_message := format('Le dossier de %s a ete rejete.', coalesce(new.full_name, 'Candidat'));
    else
      return new;
    end if;
  else
    return new;
  end if;

  insert into public.notifications (
    center_id,
    user_id,
    type,
    title,
    message,
    channel,
    is_read,
    metadata
  ) values (
    v_center_id,
    null,
    v_type,
    v_title,
    v_message,
    'in_app',
    false,
    jsonb_build_object(
      'roles', jsonb_build_array('admin', 'secretary'),
      'targetView', 'preregistration',
      'preRegistrationId', new.id
    )
  );

  return new;
end;
$$;

drop trigger if exists trg_pre_registrations_notify on public.pre_registrations;
create trigger trg_pre_registrations_notify
after insert or update on public.pre_registrations
for each row execute function public.push_pre_registration_notification();

commit;

