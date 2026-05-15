-- 07_REPAIR_DATA: Normalisation des rôles et correctifs de données
-- Ce script s'assure que les rôles en base correspondent aux attentes des politiques RLS

-- 1. Mise à jour des rôles dans la table profiles
UPDATE public.profiles SET role = 'admin' WHERE role ILIKE 'admin%';
UPDATE public.profiles SET role = 'secretary' WHERE role ILIKE 'secr%';
UPDATE public.profiles SET role = 'trainer' WHERE role ILIKE 'form%' OR role ILIKE 'train%';
UPDATE public.profiles SET role = 'student' WHERE role ILIKE 'eleve%' OR role ILIKE 'stud%';

-- 2. Ajout d'une contrainte de validation si elle n'existe pas (ou mise à jour)
-- On supprime d'abord l'ancienne contrainte si elle existe pour la recréer proprement
DO $$ 
BEGIN 
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'secretary', 'trainer', 'student', 'personnel'));
EXCEPTION 
    WHEN others THEN NULL; 
END $$;

-- 3. Correction de la fonction get_user_role pour être insensible à la casse et plus robuste
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  -- On récupère le rôle en minuscules pour la comparaison
  SELECT LOWER(role) INTO user_role FROM public.profiles WHERE id = auth.uid();
  RETURN user_role;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- 4. Mise à jour des politiques RLS pour être plus permissives pendant le débogage
-- On s'assure que les admins ont un accès total
DROP POLICY IF EXISTS "Admins have full access on students" ON students;
CREATE POLICY "Admins have full access on students" ON students FOR ALL 
USING ( get_user_role() = 'admin' );

DROP POLICY IF EXISTS "Admins have full access on enrollments" ON enrollments;
CREATE POLICY "Admins have full access on enrollments" ON enrollments FOR ALL 
USING ( get_user_role() = 'admin' );

-- 5. S'assurer que les profils sont lisibles par tous les utilisateurs authentifiés
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON profiles;
CREATE POLICY "Profiles are viewable by authenticated users" ON profiles FOR SELECT 
USING ( auth.role() = 'authenticated' );
