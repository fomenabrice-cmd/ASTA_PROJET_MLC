begin;

alter table if exists public.pre_registrations
  add column if not exists city text,
  add column if not exists neighborhood text,
  add column if not exists software_used jsonb not null default '[]'::jsonb;

update public.pre_registrations
set city = coalesce(city, nullif(trim(split_part(address, ',', 1)), ''))
where address is not null
  and coalesce(city, '') = '';

update public.pre_registrations
set neighborhood = coalesce(neighborhood, nullif(trim(substring(address from position(',' in address) + 1)), ''))
where address is not null
  and position(',' in address) > 0
  and coalesce(neighborhood, '') = '';

drop policy if exists trainings_public_read_active on public.trainings;
create policy trainings_public_read_active
  on public.trainings
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists sessions_public_read_open on public.sessions;
create policy sessions_public_read_open
  on public.sessions
  for select
  to anon, authenticated
  using (status in ('draft', 'open', 'ongoing'));

commit;
