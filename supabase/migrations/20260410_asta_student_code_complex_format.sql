-- Matricule eleve renforce (format complexe + unicite forte)
-- Exemple: ASTA-2604-JEA-7F2A9C-000123
--          |    |    |   |      |
--          |    |    |   |      +-- sequence globale
--          |    |    |   +--------- segment aleatoire hexadecimal
--          |    |    +------------- derive du nom (3 lettres)
--          |    +------------------ annee/mois (YYMM)
--          +----------------------- prefixe ASTA

create sequence if not exists public.student_code_seq
  as bigint
  start with 1
  increment by 1
  minvalue 1
  cache 1;

create or replace function public.generate_student_code()
returns trigger
language plpgsql
as $$
declare
  ym_part text;
  name_part text;
  random_part text;
  seq_part text;
  clean_name text;
begin
  if new.student_code is not null and btrim(new.student_code) <> '' then
    return new;
  end if;

  ym_part := to_char(timezone('utc', now()), 'YYMM');

  clean_name := upper(regexp_replace(coalesce(new.full_name, ''), '[^A-Za-z]', '', 'g'));
  if clean_name is null or clean_name = '' then
    clean_name := 'STD';
  end if;
  name_part := rpad(substr(clean_name, 1, 3), 3, 'X');

  -- Compatible sans pgcrypto: derive 6 caracteres pseudo-aleatoires
  random_part := upper(substr(md5(clock_timestamp()::text || random()::text || coalesce(new.full_name, '')), 1, 6));
  seq_part := lpad(nextval('public.student_code_seq')::text, 6, '0');

  new.student_code := format('ASTA-%s-%s-%s-%s', ym_part, name_part, random_part, seq_part);
  return new;
end;
$$;

drop trigger if exists trg_students_code on public.students;
create trigger trg_students_code
before insert on public.students
for each row execute function public.generate_student_code();
