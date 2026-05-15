-- Add preferred_schedule to sessions table
alter table if exists public.sessions
  add column if not exists preferred_schedule text;

-- Update existing sessions with a default value if needed (optional)
-- update public.sessions set preferred_schedule = 'COURS DU JOUR (09H30 - 11H30)' where preferred_schedule is null;
