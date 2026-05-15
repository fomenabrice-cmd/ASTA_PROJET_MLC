begin;

alter table if exists public.trainings
  alter column description set default '';

update public.trainings
set description = concat('Programme de formation : ', coalesce(title, 'Pack ASTA'))
where coalesce(trim(description), '') = '';

commit;

