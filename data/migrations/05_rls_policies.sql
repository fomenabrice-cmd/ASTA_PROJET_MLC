-- 05_RLS_POLICIES: Sécurité et Visibilité (CORRECTIF)
-- On active RLS sur les tables sensibles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE trainings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- POLITIQUES PROFILES
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;
CREATE POLICY "Profiles are viewable by everyone" ON profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- POLITIQUES STUDENTS (Correction visibilité)
DROP POLICY IF EXISTS "Staff can view all students" ON students;
CREATE POLICY "Staff can view all students" ON students FOR SELECT 
USING ( get_user_role() IN ('admin', 'secretary', 'trainer') OR auth.uid() = profile_id );

DROP POLICY IF EXISTS "Admins have full access on students" ON students;
CREATE POLICY "Admins have full access on students" ON students FOR ALL 
USING ( get_user_role() = 'admin' );

DROP POLICY IF EXISTS "Students can view own record" ON students;
CREATE POLICY "Students can view own record" ON students FOR SELECT 
USING ( profile_id = auth.uid() );

-- POLITIQUES ENROLLMENTS
DROP POLICY IF EXISTS "Staff can view all enrollments" ON enrollments;
CREATE POLICY "Staff can view all enrollments" ON enrollments FOR SELECT 
USING ( get_user_role() IN ('admin', 'secretary', 'trainer') );

DROP POLICY IF EXISTS "Admins have full access on enrollments" ON enrollments;
CREATE POLICY "Admins have full access on enrollments" ON enrollments FOR ALL 
USING ( get_user_role() = 'admin' );

DROP POLICY IF EXISTS "Students can view own enrollments" ON enrollments;
CREATE POLICY "Students can view own enrollments" ON enrollments FOR SELECT 
USING ( student_id IN (SELECT id FROM students WHERE profile_id = auth.uid()) );

-- POLITIQUES TRAININGS & SESSIONS
DROP POLICY IF EXISTS "Trainings are viewable by everyone" ON trainings;
CREATE POLICY "Trainings are viewable by everyone" ON trainings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Sessions are viewable by everyone" ON sessions;
CREATE POLICY "Sessions are viewable by everyone" ON sessions FOR SELECT USING (true);

-- POLITIQUES PEDAGOGY
ALTER TABLE trainer_course_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Trainers can manage own logs" ON trainer_course_logs;
CREATE POLICY "Trainers can manage own logs" ON trainer_course_logs FOR ALL 
USING ( trainer_id = auth.uid() );

DROP POLICY IF EXISTS "Staff can view all logs" ON trainer_course_logs;
CREATE POLICY "Staff can view all logs" ON trainer_course_logs FOR SELECT 
USING ( get_user_role() IN ('admin', 'secretary') );

ALTER TABLE student_program_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Students can view own progress" ON student_program_progress;
CREATE POLICY "Students can view own progress" ON student_program_progress FOR SELECT 
USING ( student_id IN (SELECT id FROM students WHERE profile_id = auth.uid()) );

DROP POLICY IF EXISTS "Staff can manage all progress" ON student_program_progress;
CREATE POLICY "Staff can manage all progress" ON student_program_progress FOR ALL 
USING ( get_user_role() IN ('admin', 'secretary', 'trainer') );
