-- FIX_STUDENTS_ENROLLMENTS_STAFF_ACCESS
-- Permettre aux admins/secrétaires de voir les étudiants et inscriptions de leur centre

DROP POLICY IF EXISTS "students_select" ON public.students;
CREATE POLICY "students_select"
ON public.students
FOR SELECT
USING (
    center_id = public.get_my_center_id() 
    OR public.is_admin_or_secretary()
);

DROP POLICY IF EXISTS "enrollments_select" ON public.enrollments;
CREATE POLICY "enrollments_select"
ON public.enrollments
FOR SELECT
USING (
    center_id = public.get_my_center_id() 
    OR public.is_admin_or_secretary()
);
