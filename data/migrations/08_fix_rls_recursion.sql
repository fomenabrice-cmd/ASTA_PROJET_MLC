-- 08_FIX_RLS_RECURSION: Correction des récursions infinies et isolation multi-tenant
-- Basé sur les instructions de l'expert Supabase

-- ÉTAPE 0 : S'assurer que les colonnes center_id existent (idempotent)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='center_id') THEN
        ALTER TABLE public.profiles ADD COLUMN center_id UUID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='students' AND column_name='center_id') THEN
        ALTER TABLE public.students ADD COLUMN center_id UUID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='enrollments' AND column_name='center_id') THEN
        ALTER TABLE public.enrollments ADD COLUMN center_id UUID;
    END IF;
END $$;

-- ÉTAPE 1 — SUPPRESSION TOTALE DES POLICIES EXISTANTES (Normales et Restrictives)
DROP POLICY IF EXISTS "students_select" ON students;
DROP POLICY IF EXISTS "students_insert" ON students;
DROP POLICY IF EXISTS "students_update" ON students;
DROP POLICY IF EXISTS "students_delete" ON students;
DROP POLICY IF EXISTS "students_center_isolation" ON students;

DROP POLICY IF EXISTS "enrollments_select" ON enrollments;
DROP POLICY IF EXISTS "enrollments_insert" ON enrollments;
DROP POLICY IF EXISTS "enrollments_update" ON enrollments;
DROP POLICY IF EXISTS "enrollments_delete" ON enrollments;
DROP POLICY IF EXISTS "enrollments_center_isolation" ON enrollments;

-- Supprimer aussi les anciennes policies de 05_rls_policies.sql et autres migrations
DROP POLICY IF EXISTS "Staff can view all students" ON students;
DROP POLICY IF EXISTS "Admins have full access on students" ON students;
DROP POLICY IF EXISTS "Students can view own record" ON students;
DROP POLICY IF EXISTS "Staff can view all enrollments" ON enrollments;
DROP POLICY IF EXISTS "Admins have full access on enrollments" ON enrollments;
DROP POLICY IF EXISTS "Students can view own enrollments" ON enrollments;

-- ÉTAPE 2 — CRÉER FONCTION SÉCURISÉE (SECURITY DEFINER pour éviter la récursion)
CREATE OR REPLACE FUNCTION public.get_my_center_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT center_id FROM profiles WHERE id = auth.uid();
$$;

-- ÉTAPE 3 — ACTIVER RLS
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;

-- ÉTAPE 4 — NOUVELLES POLICIES SANS RÉCURSION

-- STUDENTS
CREATE POLICY "students_select"
ON students
FOR SELECT
USING (center_id = public.get_my_center_id());

CREATE POLICY "students_insert"
ON students
FOR INSERT
WITH CHECK (center_id = public.get_my_center_id());

CREATE POLICY "students_update"
ON students
FOR UPDATE
USING (center_id = public.get_my_center_id());

CREATE POLICY "students_delete"
ON students
FOR DELETE
USING (center_id = public.get_my_center_id());

-- ENROLLMENTS
CREATE POLICY "enrollments_select"
ON enrollments
FOR SELECT
USING (center_id = public.get_my_center_id());

CREATE POLICY "enrollments_insert"
ON enrollments
FOR INSERT
WITH CHECK (center_id = public.get_my_center_id());

CREATE POLICY "enrollments_update"
ON enrollments
FOR UPDATE
USING (center_id = public.get_my_center_id());

CREATE POLICY "enrollments_delete"
ON enrollments
FOR DELETE
USING (center_id = public.get_my_center_id());
