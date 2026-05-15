create table if not exists public.role_definitions (
  key text primary key,
  label text not null,
  builtin boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.role_view_access (
  role_key text not null references public.role_definitions(key) on delete cascade,
  view_id text not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (role_key, view_id)
);

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin','secretary','trainer','student','superadmin'));

alter table public.profiles
  add column if not exists custom_role_key text references public.role_definitions(key) on delete set null;

insert into public.role_definitions (key, label, builtin)
values
  ('admin', 'Administrateur', true),
  ('secretary', 'Secretaire', true),
  ('personnel', 'Personnel', true),
  ('intern', 'Stagiaire', true),
  ('student', 'Eleve', true),
  ('superadmin', 'Superadmin', true)
on conflict (key) do update
set label = excluded.label,
    builtin = excluded.builtin,
    updated_at = timezone('utc', now());

delete from public.role_view_access
where role_key in ('admin','secretary','personnel','intern','student','superadmin');

insert into public.role_view_access (role_key, view_id)
values
  ('superadmin', 'dashboard'),
  ('superadmin', 'preregistration'),
  ('superadmin', 'users'),
  ('superadmin', 'sessions'),
  ('superadmin', 'attendance'),
  ('superadmin', 'registration'),
  ('superadmin', 'ratings'),
  ('superadmin', 'pedagogy'),
  ('superadmin', 'internships'),
  ('superadmin', 'defenses'),
  ('superadmin', 'manage_courses'),
  ('superadmin', 'shop_orders'),
  ('superadmin', 'messaging'),
  ('superadmin', 'purchase'),
  ('superadmin', 'finance'),
  ('superadmin', 'myprofile'),
  ('superadmin', 'settings'),
  ('admin', 'dashboard'),
  ('admin', 'preregistration'),
  ('admin', 'users'),
  ('admin', 'sessions'),
  ('admin', 'attendance'),
  ('admin', 'registration'),
  ('admin', 'ratings'),
  ('admin', 'pedagogy'),
  ('admin', 'internships'),
  ('admin', 'defenses'),
  ('admin', 'manage_courses'),
  ('admin', 'shop_orders'),
  ('admin', 'messaging'),
  ('admin', 'purchase'),
  ('admin', 'finance'),
  ('admin', 'myprofile'),
  ('secretary', 'dashboard'),
  ('secretary', 'preregistration'),
  ('secretary', 'users'),
  ('secretary', 'sessions'),
  ('secretary', 'attendance'),
  ('secretary', 'registration'),
  ('secretary', 'ratings'),
  ('secretary', 'pedagogy'),
  ('secretary', 'internships'),
  ('secretary', 'defenses'),
  ('secretary', 'messaging'),
  ('secretary', 'purchase'),
  ('secretary', 'finance'),
  ('secretary', 'myprofile'),
  ('personnel', 'dashboard'),
  ('personnel', 'pedagogy'),
  ('personnel', 'sessions'),
  ('personnel', 'attendance'),
  ('personnel', 'internships'),
  ('personnel', 'defenses'),
  ('personnel', 'myprofile'),
  ('intern', 'dashboard'),
  ('intern', 'internships'),
  ('intern', 'myprofile'),
  ('student', 'dashboard'),
  ('student', 'purchase'),
  ('student', 'myprofile')
on conflict do nothing;

alter table public.role_definitions enable row level security;
alter table public.role_view_access enable row level security;

drop policy if exists role_definitions_read on public.role_definitions;
create policy role_definitions_read
  on public.role_definitions
  for select
  using (auth.role() = 'authenticated');

drop policy if exists role_definitions_manage_superadmin on public.role_definitions;
create policy role_definitions_manage_superadmin
  on public.role_definitions
  for all
  using (
    exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and (role = 'superadmin' or email = 'fomenabrice@gmail.com')
    )
  )
  with check (
    exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and (role = 'superadmin' or email = 'fomenabrice@gmail.com')
    )
  );

drop policy if exists role_view_access_read on public.role_view_access;
create policy role_view_access_read
  on public.role_view_access
  for select
  using (auth.role() = 'authenticated');

drop policy if exists role_view_access_manage_superadmin on public.role_view_access;
create policy role_view_access_manage_superadmin
  on public.role_view_access
  for all
  using (
    exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and (role = 'superadmin' or email = 'fomenabrice@gmail.com')
    )
  )
  with check (
    exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and (role = 'superadmin' or email = 'fomenabrice@gmail.com')
    )
  );

drop policy if exists profiles_custom_role_superadmin_update on public.profiles;
create policy profiles_custom_role_superadmin_update
  on public.profiles
  for update
  using (
    exists (
      select 1
      from public.profiles as me
      where me.id = auth.uid()
        and (me.role = 'superadmin' or me.email = 'fomenabrice@gmail.com')
    )
  )
  with check (
    exists (
      select 1
      from public.profiles as me
      where me.id = auth.uid()
        and (me.role = 'superadmin' or me.email = 'fomenabrice@gmail.com')
    )
  );
