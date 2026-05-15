-- Add preferred_schedule to pre_registrations table
alter table public.pre_registrations
  add column if not exists preferred_schedule text;

-- Update existing records if needed (optional)
-- update public.pre_registrations set preferred_schedule = '' where preferred_schedule is null;
