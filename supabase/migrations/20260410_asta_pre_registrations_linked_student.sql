-- Ensure accepted pre-registrations can store the created student link.
alter table if exists public.pre_registrations
  add column if not exists linked_student_id uuid references public.students(id) on delete set null;

create index if not exists idx_pre_registrations_linked_student
  on public.pre_registrations(linked_student_id);

