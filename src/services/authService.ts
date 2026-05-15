import { formatSupabaseError, supabase, assertSupabaseConfigured } from '@/src/lib/supabase';
import type { AppRole, AppUser } from '@/src/types/asta';

type ProfileRole = 'admin' | 'secretary' | 'trainer' | 'student' | 'superadmin';

function toAppRole(role: ProfileRole | null | undefined): AppRole {
  if (role === 'superadmin') {
    return 'admin';
  }
  if (role === 'trainer') {
    return 'personnel';
  }
  return role || 'student';
}

async function resolveEffectiveCenterId(userId: string, fallbackCenterId?: string | null) {
  if (fallbackCenterId) {
    return fallbackCenterId;
  }

  const { data: studentData, error: studentError } = await supabase
    .from('students')
    .select('center_id, enrollments(session_id, sessions(center_id))')
    .eq('profile_id', userId)
    .maybeSingle();

  if (studentError) {
    throw new Error(formatSupabaseError(studentError, 'Impossible de retrouver le centre de l eleve connecte.'));
  }

  if (studentData?.center_id) {
    return studentData.center_id as string;
  }

  const enrollmentSessionCenterId = Array.isArray(studentData?.enrollments)
    ? studentData.enrollments.find((row: any) => row?.sessions?.center_id)?.sessions?.center_id
    : null;

  if (enrollmentSessionCenterId) {
    return enrollmentSessionCenterId as string;
  }

  // Fallback to the first available center if only one exists or as a general safety
  const { data: profileWithCenter } = await supabase
    .from('profiles')
    .select('center_id')
    .not('center_id', 'is', null)
    .limit(1)
    .maybeSingle();

  return profileWithCenter?.center_id || null;
}

async function resolveAvatarUrl(path?: string | null) {
  if (!path) {
    return undefined;
  }

  const { data, error } = await supabase.storage.from('profile-photos').createSignedUrl(path, 60 * 60);
  if (error) {
    console.warn('[auth/avatar] signed url generation failed', error);
    return undefined;
  }

  return data?.signedUrl;
}

async function fetchProfileUser(userId: string): Promise<AppUser | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, custom_role_key, center_id, avatar_path')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de recuperer le profil utilisateur.'));
  }

  if (!data) {
    return null;
  }

  let customRoleLabel: string | null = null;
  if (data.custom_role_key) {
    const { data: roleData, error: roleError } = await supabase
      .from('role_definitions')
      .select('label')
      .eq('key', data.custom_role_key)
      .maybeSingle();

    if (roleError) {
      throw new Error(formatSupabaseError(roleError, 'Impossible de recuperer le role personnalise utilisateur.'));
    }

    customRoleLabel = roleData?.label || null;
  }

  const effectiveCenterId = await resolveEffectiveCenterId(userId, data.center_id);
  const avatarUrl = await resolveAvatarUrl(data.avatar_path);

  return {
    id: data.id,
    email: data.email || '',
    name: data.full_name || data.email || 'Utilisateur ASTA',
    role: toAppRole(data.role),
    customRoleKey: data.custom_role_key || null,
    customRoleLabel,
    centerId: effectiveCenterId || undefined,
    avatar: avatarUrl,
  };
}

export async function loginWithPassword(email: string, password: string) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  
  if (error) {
    throw new Error(formatSupabaseError(error, 'Identifiants invalides. Veuillez reessayer.'));
  }

  if (!data.user) {
    throw new Error('Utilisateur introuvable.');
  }

  const profile = await fetchProfileUser(data.user.id);
  if (!profile) {
    // If profile is missing, we might need to sign out or handle it
    await supabase.auth.signOut();
    throw new Error('Profil ASTA introuvable pour ce compte. Contactez l\'administrateur.');
  }

  return profile;
}

export async function getCurrentAppUser() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session?.user) {
    return null;
  }

  return fetchProfileUser(session.user.id);
}

export async function logoutCurrentUser() {
  await supabase.auth.signOut();
}
