insert into public.trainings (title, slug, description, category, duration_value, duration_unit, registration_fee, tuition_fee, is_active)
values
  ('Archicad + IA', 'archicad-ia', 'Parcours architecture numerique avec usages IA appliques.', 'Architecture', 2, 'months', 15000, 150000, true),
  ('Archicad + Lumion + Twinmotion', 'archicad-lumion-twinmotion', 'Modelisation BIM et rendu immersif.', 'Visualization', 2, 'months', 15000, 180000, true),
  ('Revit', 'revit', 'Conception BIM et documentation technique sous Revit.', 'BIM', 3, 'months', 15000, 220000, true)
on conflict (slug) do update
set
  description = excluded.description,
  category = excluded.category,
  duration_value = excluded.duration_value,
  duration_unit = excluded.duration_unit,
  registration_fee = excluded.registration_fee,
  tuition_fee = excluded.tuition_fee,
  is_active = excluded.is_active;

update public.trainings
set
  schedule_text = case slug
    when 'archicad-ia' then '17h30 - 20h30'
    when 'archicad-lumion-twinmotion' then '08h00 - 12h00'
    when 'revit' then '18h00 - 21h00'
    else schedule_text
  end,
  days_of_week = case slug
    when 'archicad-ia' then array['Monday', 'Wednesday', 'Friday']
    when 'archicad-lumion-twinmotion' then array['Tuesday', 'Thursday', 'Saturday']
    when 'revit' then array['Monday', 'Tuesday', 'Thursday']
    else days_of_week
  end
where slug in ('archicad-ia', 'archicad-lumion-twinmotion', 'revit');

with training_rows as (
  select id, slug from public.trainings
)
insert into public.sessions (training_id, name, start_date, end_date, days_of_week, start_time, end_time, max_students, location, status, notes)
values
  ((select id from training_rows where slug = 'archicad-ia'), 'Session Avril 2026 - Archicad + IA', '2026-04-15', '2026-06-15', array['Monday', 'Wednesday', 'Friday'], '17:30', '20:30', 18, 'Centre ASTA Yaounde', 'open', 'Cohorte du soir'),
  ((select id from training_rows where slug = 'archicad-lumion-twinmotion'), 'Session Mai 2026 - Visualization Pro', '2026-05-03', '2026-07-03', array['Tuesday', 'Thursday', 'Saturday'], '08:00', '12:00', 16, 'Centre ASTA Douala', 'open', 'Weekend intensif'),
  ((select id from training_rows where slug = 'revit'), 'Session Juin 2026 - Revit BIM', '2026-06-10', '2026-09-10', array['Monday', 'Tuesday', 'Thursday'], '18:00', '21:00', 15, 'Centre ASTA Yaounde', 'draft', 'Ouverture des admissions'),
  ((select id from training_rows where slug = 'archicad-ia'), 'Session Mars 2026 - Archicad + IA', '2026-03-01', '2026-05-01', array['Monday', 'Wednesday', 'Friday'], '17:30', '20:30', 18, 'Centre ASTA Yaounde', 'ongoing', 'Promotion deja demarree')
on conflict do nothing;

insert into public.pedagogical_softwares (name, slug, description, is_active)
values
  ('Archicad', 'archicad', 'Modelisation complete d''un projet architectural et workflow BIM.', true),
  ('Lumion', 'lumion', 'Rendu photo-realiste et animation en temps reel.', true),
  ('Revit', 'revit-software', 'Conception BIM avancee pour l''architecture.', true)
on conflict (slug) do update
set
  name = excluded.name,
  description = excluded.description,
  is_active = excluded.is_active;

with software_rows as (
  select id, slug from public.pedagogical_softwares
),
steps(software_slug, step_order, title) as (
  values
    ('archicad', 1, 'Interface et outils de dessin'),
    ('archicad', 2, 'Modelisation 3D (murs, dalles, toits)'),
    ('archicad', 3, 'Objets et bibliotheques'),
    ('archicad', 4, 'Documentation et mise en page'),
    ('lumion', 1, 'Importation de modeles'),
    ('lumion', 2, 'Materiaux et textures'),
    ('lumion', 3, 'Eclairage et environnement'),
    ('lumion', 4, 'Rendu image et video'),
    ('revit-software', 1, 'Familles et parametres'),
    ('revit-software', 2, 'Modelisation BIM'),
    ('revit-software', 3, 'Collaboration et workflow')
)
insert into public.pedagogical_software_steps (software_id, step_order, title)
select
  s.id,
  st.step_order,
  st.title
from steps st
join software_rows s on s.slug = st.software_slug
on conflict (software_id, step_order) do update
set title = excluded.title;

with training_rows as (
  select id, slug from public.trainings
),
software_rows as (
  select id, slug from public.pedagogical_softwares
)
insert into public.training_softwares (training_id, software_id)
values
  ((select id from training_rows where slug = 'archicad-ia'), (select id from software_rows where slug = 'archicad')),
  ((select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from software_rows where slug = 'archicad')),
  ((select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from software_rows where slug = 'lumion')),
  ((select id from training_rows where slug = 'revit'), (select id from software_rows where slug = 'revit-software'))
on conflict (training_id, software_id) do nothing;

insert into public.students (full_name, email, phone, gender, address, education_level, profession, source_pre_registration_id, created_at)
values
  ('Merveille Tchoua', 'merveille.tchoua@example.com', '699001005', 'female', 'Mokolo, Yaounde', 'Licence', 'Freelance', (select id from public.pre_registrations where email = 'merveille.tchoua@example.com'), '2026-03-27 10:00:00+00'),
  ('Cedric Nguena', 'cedric.nguena@example.com', '699001006', 'male', 'Deido, Douala', 'BTS', 'Modeleur 3D', (select id from public.pre_registrations where email = 'cedric.nguena@example.com'), '2026-03-27 11:00:00+00'),
  ('Sonia Ekani', 'sonia.ekani@example.com', '699001007', 'female', 'Biyem-Assi, Yaounde', 'Licence', 'Etudiante', (select id from public.pre_registrations where email = 'sonia.ekani@example.com'), '2026-03-28 09:00:00+00'),
  ('Arielle Ndzi', 'arielle.ndzi@example.com', '699001009', 'female', 'Mvan, Yaounde', 'Licence', 'Architecte', (select id from public.pre_registrations where email = 'arielle.ndzi@example.com'), '2026-02-22 12:00:00+00'),
  ('Paul Essomba', 'paul.essomba@example.com', '699001011', 'male', 'Bonanjo, Douala', 'BTS', 'Dessinateur', null, '2026-03-01 08:00:00+00'),
  ('Gloria Meka', 'gloria.meka@example.com', '699001012', 'female', 'Odza, Yaounde', 'Master', 'Architecte junior', null, '2026-03-05 09:00:00+00')
on conflict (email) do nothing;

insert into public.trainers (full_name, email, phone, specialty, bio, hourly_rate, percent_rate, is_active)
values
  ('Jean Formateur', 'jean.formateur@asta.com', '699100001', 'BIM & coordination', 'Expert Archicad et coordination BIM.', 12000, 20, true),
  ('Sophie Experte', 'sophie.experte@asta.com', '699100002', 'Visualization & Revit', 'Formatrice senior sur le rendu 3D et le BIM.', 15000, 22, true)
on conflict do nothing;

with student_rows as (
  select id, email from public.students
),
training_rows as (
  select id, slug, registration_fee, tuition_fee from public.trainings
),
session_rows as (
  select id, name, training_id from public.sessions
)
insert into public.enrollments (student_id, training_id, session_id, enrollment_date, status, registration_fee, tuition_fee, discount_amount, amount_paid)
values
  ((select id from student_rows where email = 'merveille.tchoua@example.com'), (select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), '2026-03-27', 'enrolled', 15000, 180000, 0, 90000),
  ((select id from student_rows where email = 'cedric.nguena@example.com'), (select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), '2026-03-27', 'in_progress', 15000, 180000, 10000, 185000),
  ((select id from student_rows where email = 'sonia.ekani@example.com'), (select id from training_rows where slug = 'revit'), (select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), '2026-03-28', 'enrolled', 15000, 220000, 0, 15000),
  ((select id from student_rows where email = 'arielle.ndzi@example.com'), (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Mars 2026 - Archicad + IA'), '2026-02-22', 'in_progress', 15000, 150000, 0, 165000),
  ((select id from student_rows where email = 'paul.essomba@example.com'), (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Avril 2026 - Archicad + IA'), '2026-03-05', 'enrolled', 15000, 150000, 5000, 30000),
  ((select id from student_rows where email = 'gloria.meka@example.com'), (select id from training_rows where slug = 'revit'), (select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), '2026-03-10', 'enrolled', 15000, 220000, 0, 45000)
on conflict (student_id, session_id) do nothing;

with trainer_rows as (
  select id, email from public.trainers
),
session_rows as (
  select id, name from public.sessions
)
insert into public.session_trainers (session_id, trainer_id)
values
  ((select id from session_rows where name = 'Session Avril 2026 - Archicad + IA'), (select id from trainer_rows where email = 'jean.formateur@asta.com')),
  ((select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), (select id from trainer_rows where email = 'sophie.experte@asta.com')),
  ((select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), (select id from trainer_rows where email = 'sophie.experte@asta.com'))
on conflict do nothing;

with enrollment_rows as (
  select e.id, s.email
  from public.enrollments e
  join public.students s on s.id = e.student_id
)
insert into public.payments (enrollment_id, student_id, amount, payment_date, payment_method, reference, notes)
select
  e.id,
  s.id,
  p.amount,
  p.payment_date,
  p.payment_method,
  p.reference,
  p.notes
from (
  values
    ('merveille.tchoua@example.com', 15000::numeric, '2026-03-27 10:15:00+00'::timestamptz, 'cash', 'ASTA-PAY-001', 'Frais d''inscription'),
    ('merveille.tchoua@example.com', 75000::numeric, '2026-04-02 09:00:00+00'::timestamptz, 'mobile_money', 'ASTA-PAY-002', 'Premiere tranche'),
    ('cedric.nguena@example.com', 185000::numeric, '2026-03-27 11:30:00+00'::timestamptz, 'bank_transfer', 'ASTA-PAY-003', 'Paiement quasi complet'),
    ('sonia.ekani@example.com', 15000::numeric, '2026-03-28 09:30:00+00'::timestamptz, 'cash', 'ASTA-PAY-004', 'Inscription'),
    ('arielle.ndzi@example.com', 165000::numeric, '2026-02-22 12:30:00+00'::timestamptz, 'mobile_money', 'ASTA-PAY-005', 'Paiement complet'),
    ('gloria.meka@example.com', 45000::numeric, '2026-03-12 10:10:00+00'::timestamptz, 'card', 'ASTA-PAY-006', 'Avance initiale')
) as p(email, amount, payment_date, payment_method, reference, notes)
join public.students s on s.email = p.email
join enrollment_rows e on e.email = p.email
on conflict do nothing;

with training_rows as (
  select id, slug from public.trainings
),
session_rows as (
  select id, name from public.sessions
)
insert into public.pre_registrations (
  full_name,
  email,
  phone,
  gender,
  date_of_birth,
  address,
  education_level,
  profession,
  selected_training_id,
  selected_session_id,
  motivation,
  status,
  submitted_at,
  reviewed_at,
  review_note
)
values
  ('Brice Etoa', 'brice.etoa@example.com', '699001001', 'male', '1998-02-10', 'Bastos, Yaounde', 'Licence', 'Dessinateur', (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Avril 2026 - Archicad + IA'), 'Se perfectionner en BIM', 'pending', '2026-04-01 09:15:00+00', null, null),
  ('Nadia Fouda', 'nadia.fouda@example.com', '699001002', 'female', '2000-06-08', 'Akwa, Douala', 'Master', 'Architecte junior', (select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), 'Mieux presenter ses projets', 'pending', '2026-04-01 11:45:00+00', null, null),
  ('Jordan Ndzi', 'jordan.ndzi@example.com', '699001003', 'male', '1997-01-20', 'Melen, Yaounde', 'BTS', 'Technicien', (select id from training_rows where slug = 'revit'), (select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), 'Basculer vers le BIM', 'pending', '2026-04-02 08:00:00+00', null, null),
  ('Aicha Mvogo', 'aicha.mvogo@example.com', '699001004', 'female', '2001-12-12', 'Bonamoussadi, Douala', 'Licence', 'Etudiante', (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Avril 2026 - Archicad + IA'), 'Acquerir des competences IA', 'pending', '2026-04-02 15:20:00+00', null, null),
  ('Merveille Tchoua', 'merveille.tchoua@example.com', '699001005', 'female', '1999-03-14', 'Mokolo, Yaounde', 'Licence', 'Freelance', (select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), 'Produire des rendus de meilleure qualite', 'accepted', '2026-03-25 08:30:00+00', '2026-03-27 10:00:00+00', 'Dossier valide'),
  ('Cedric Nguena', 'cedric.nguena@example.com', '699001006', 'male', '1996-09-07', 'Deido, Douala', 'BTS', 'Modeleur 3D', (select id from training_rows where slug = 'archicad-lumion-twinmotion'), (select id from session_rows where name = 'Session Mai 2026 - Visualization Pro'), 'Structurer son workflow de production', 'accepted', '2026-03-24 07:10:00+00', '2026-03-27 11:00:00+00', 'Bon profil'),
  ('Sonia Ekani', 'sonia.ekani@example.com', '699001007', 'female', '2002-04-01', 'Biyem-Assi, Yaounde', 'Licence', 'Etudiante', (select id from training_rows where slug = 'revit'), (select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), 'Se specialiser en coordination BIM', 'accepted', '2026-03-23 09:50:00+00', '2026-03-28 09:00:00+00', 'Inscription confirmee'),
  ('Michel Kouam', 'michel.kouam@example.com', '699001008', 'male', '1995-08-19', 'Bonapriso, Douala', 'Master', 'Ingenieur', (select id from training_rows where slug = 'revit'), (select id from session_rows where name = 'Session Juin 2026 - Revit BIM'), 'Monter en competence BIM', 'rejected', '2026-03-18 14:30:00+00', '2026-03-20 10:45:00+00', 'Dossier incomplet'),
  ('Arielle Ndzi', 'arielle.ndzi@example.com', '699001009', 'female', '1998-11-22', 'Mvan, Yaounde', 'Licence', 'Architecte', (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Mars 2026 - Archicad + IA'), 'Ajouter de l IA a ses livrables', 'accepted', '2026-02-20 10:00:00+00', '2026-02-22 12:00:00+00', 'Promotion precedente'),
  ('Ulrich Wamba', 'ulrich.wamba@example.com', '699001010', 'male', '2000-05-17', 'Logpom, Douala', 'BTS', 'Etudiant', (select id from training_rows where slug = 'archicad-ia'), (select id from session_rows where name = 'Session Avril 2026 - Archicad + IA'), 'Developper des competences BIM', 'pending', '2026-04-03 13:40:00+00', null, null)
on conflict do nothing;
