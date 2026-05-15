begin;

alter table public.pre_registrations
  add column if not exists center_id uuid references public.centers(id) on delete set null;

update public.pre_registrations pr
set center_id = s.center_id
from public.sessions s
where pr.selected_session_id = s.id
  and (pr.center_id is null or pr.center_id <> s.center_id);

commit;
