-- Ratings & Feedback real storage for "Notation & feedback"

create table if not exists public.feedback_ratings (
  id uuid primary key default gen_random_uuid(),
  from_entity_type text not null check (from_entity_type in ('admin', 'secretary', 'trainer', 'student', 'personnel')),
  from_entity_id text not null,
  to_entity_type text not null check (to_entity_type in ('trainer', 'student')),
  to_entity_id text not null,
  rating_type text not null check (rating_type in ('to_student', 'to_trainer')),
  criteria jsonb not null default '{}'::jsonb,
  comment text,
  posted_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_feedback_ratings_posted_at on public.feedback_ratings(posted_at desc);
create index if not exists idx_feedback_ratings_to_entity on public.feedback_ratings(to_entity_type, to_entity_id);
create index if not exists idx_feedback_ratings_from_entity on public.feedback_ratings(from_entity_type, from_entity_id);

create or replace function public.set_feedback_rating_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is null then
    new.created_by := auth.uid();
  end if;
  if new.posted_at is null then
    new.posted_at := timezone('utc', now());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_feedback_ratings_defaults on public.feedback_ratings;
create trigger trg_feedback_ratings_defaults
before insert on public.feedback_ratings
for each row execute function public.set_feedback_rating_defaults();

drop trigger if exists trg_feedback_ratings_updated_at on public.feedback_ratings;
create trigger trg_feedback_ratings_updated_at
before update on public.feedback_ratings
for each row execute function public.set_updated_at();

alter table public.feedback_ratings enable row level security;

drop policy if exists feedback_ratings_read on public.feedback_ratings;
create policy feedback_ratings_read
on public.feedback_ratings
for select
using (
  public.is_admin()
  or public.is_secretary()
  or public.is_trainer()
  or public.is_student()
);

drop policy if exists feedback_ratings_insert on public.feedback_ratings;
create policy feedback_ratings_insert
on public.feedback_ratings
for insert
with check (
  (
    public.is_admin()
    or public.is_secretary()
    or public.is_trainer()
    or public.is_student()
  )
  and created_by = auth.uid()
);

drop policy if exists feedback_ratings_update on public.feedback_ratings;
create policy feedback_ratings_update
on public.feedback_ratings
for update
using (
  public.is_admin()
  or public.is_secretary()
  or created_by = auth.uid()
)
with check (
  public.is_admin()
  or public.is_secretary()
  or created_by = auth.uid()
);
