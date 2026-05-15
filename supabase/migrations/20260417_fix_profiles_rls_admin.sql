-- FIX_PROFILES_RLS_PERMISSIVE_ACCESS
-- Remplacer la policy restrictive sur profiles par une policy permissive pour garantir l'accès

DROP POLICY IF EXISTS profiles_center_isolation_select ON public.profiles;

CREATE POLICY profiles_center_isolation_select
  ON public.profiles
  FOR SELECT
  USING (
    center_id = public.get_my_center_id()
    OR auth.uid() = id
    OR public.is_admin_or_secretary()
  );
