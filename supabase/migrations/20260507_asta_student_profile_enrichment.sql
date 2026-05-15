begin;

alter table if exists public.profiles
  add column if not exists avatar_path text;

alter table if exists public.students
  add column if not exists city text,
  add column if not exists neighborhood text,
  add column if not exists niu text,
  add column if not exists latest_diploma text,
  add column if not exists bio text;

update public.students
set
  city = coalesce(nullif(city, ''), nullif(split_part(address, ',', 1), '')),
  neighborhood = coalesce(
    nullif(neighborhood, ''),
    nullif(
      btrim(
        case
          when position(',' in coalesce(address, '')) > 0
            then substring(address from position(',' in address) + 1)
          else ''
        end
      ),
      ''
    )
  ),
  latest_diploma = coalesce(nullif(latest_diploma, ''), nullif(education_level, ''))
where
  city is null
  or neighborhood is null
  or latest_diploma is null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists profile_photos_select_own on storage.objects;
create policy profile_photos_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists profile_photos_insert_own on storage.objects;
create policy profile_photos_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists profile_photos_update_own on storage.objects;
create policy profile_photos_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists profile_photos_delete_own on storage.objects;
create policy profile_photos_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

commit;
