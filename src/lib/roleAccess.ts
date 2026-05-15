import { runQuery, supabase } from '@/src/lib/supabase';

export type AppViewId =
  | 'dashboard'
  | 'users'
  | 'pedagogy'
  | 'finance'
  | 'purchase'
  | 'sessions'
  | 'attendance'
  | 'ratings'
  | 'registration'
  | 'preregistration'
  | 'internships'
  | 'defenses'
  | 'manage_courses'
  | 'shop_orders'
  | 'messaging'
  | 'myprofile'
  | 'settings';

export interface RoleDefinition {
  key: string;
  label: string;
  builtin: boolean;
}

export interface RoleAccessSettings {
  roles: RoleDefinition[];
  visibility: Record<string, AppViewId[]>;
}

export interface RoleAssignableProfile {
  id: string;
  fullName: string;
  email: string;
  baseRole: string;
  customRoleKey: string | null;
}

const STORAGE_KEY = 'asta:role-access-settings';

export const VIEW_CATALOG: Array<{ id: AppViewId; label: string }> = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'preregistration', label: 'Pre-inscriptions' },
  { id: 'users', label: 'Utilisateurs' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'attendance', label: 'Presences & sync' },
  { id: 'registration', label: 'Validation inscription' },
  { id: 'ratings', label: 'Notation & feedback' },
  { id: 'pedagogy', label: 'Pedagogie' },
  { id: 'internships', label: 'Stages' },
  { id: 'defenses', label: 'Soutenances' },
  { id: 'manage_courses', label: 'Gestion Boutique' },
  { id: 'shop_orders', label: 'Commandes Boutique' },
  { id: 'messaging', label: 'Messagerie' },
  { id: 'purchase', label: 'Achat de cours' },
  { id: 'finance', label: 'Finance' },
  { id: 'myprofile', label: 'Mon profil' },
  { id: 'settings', label: 'Parametres roles' },
];

export function createDefaultRoleAccessSettings(): RoleAccessSettings {
  return {
    roles: [
      { key: 'admin', label: 'Administrateur', builtin: true },
      { key: 'secretary', label: 'Secretaire', builtin: true },
      { key: 'personnel', label: 'Formateur / Personnel', builtin: true },
      { key: 'intern', label: 'Stagiaire', builtin: true },
      { key: 'student', label: 'Eleve / Apprenant', builtin: true },
      { key: 'superadmin', label: 'Superadmin', builtin: true },
    ],
    visibility: {
      superadmin: VIEW_CATALOG.map((view) => view.id),
      admin: ['dashboard', 'preregistration', 'users', 'sessions', 'attendance', 'registration', 'ratings', 'pedagogy', 'internships', 'defenses', 'manage_courses', 'shop_orders', 'messaging', 'purchase', 'finance', 'myprofile'],
      secretary: ['dashboard', 'preregistration', 'users', 'sessions', 'attendance', 'registration', 'ratings', 'pedagogy', 'internships', 'defenses', 'messaging', 'purchase', 'finance', 'myprofile'],
      personnel: ['dashboard', 'pedagogy', 'sessions', 'attendance', 'internships', 'defenses', 'myprofile'],
      intern: ['dashboard', 'internships', 'myprofile'],
      student: ['dashboard', 'users', 'purchase', 'myprofile'],
    },
  };
}

export function loadRoleAccessSettings(): RoleAccessSettings {
  if (typeof window === 'undefined') {
    return createDefaultRoleAccessSettings();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultRoleAccessSettings();
    }
    return mergeWithDefaults(JSON.parse(raw) as Partial<RoleAccessSettings>);
  } catch {
    return createDefaultRoleAccessSettings();
  }
}

function mergeWithDefaults(partial?: Partial<RoleAccessSettings>): RoleAccessSettings {
  const defaults = createDefaultRoleAccessSettings();
  return {
    roles: Array.isArray(partial?.roles) && partial?.roles.length ? partial.roles : defaults.roles,
    visibility: partial?.visibility ? { ...defaults.visibility, ...partial.visibility } : defaults.visibility,
  };
}

export function saveRoleAccessSettings(settings: RoleAccessSettings) {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent('asta:role-access-updated'));
}

export async function fetchRoleAccessFromSupabase(): Promise<RoleAccessSettings> {
  try {
    const [roles, views] = await Promise.all([
      runQuery<any[]>(supabase.from('role_definitions').select('key, label, builtin').order('builtin', { ascending: false }).order('label', { ascending: true }), 'Impossible de charger les roles depuis Supabase.'),
      runQuery<any[]>(supabase.from('role_view_access').select('role_key, view_id').order('role_key', { ascending: true }), 'Impossible de charger la visibilite des pages depuis Supabase.'),
    ]);

    const visibility: Record<string, AppViewId[]> = {};
    for (const row of views || []) {
      const viewId = String(row.view_id || '') as AppViewId;
      if (!VIEW_CATALOG.some((view) => view.id === viewId)) {
        continue;
      }
      if (!visibility[row.role_key]) {
        visibility[row.role_key] = [];
      }
      visibility[row.role_key].push(viewId);
    }

    const settings = mergeWithDefaults({
      roles: (roles || []).map((row) => ({
        key: String(row.key),
        label: String(row.label),
        builtin: Boolean(row.builtin),
      })),
      visibility,
    });

    saveRoleAccessSettings(settings);
    return settings;
  } catch (error) {
    console.warn('[roleAccess] fetch fallback to local/default settings', error);
    return loadRoleAccessSettings();
  }
}

export async function saveRoleAccessToSupabase(settings: RoleAccessSettings) {
  const rolesPayload = settings.roles.map((role) => ({
    key: role.key,
    label: role.label,
    builtin: role.builtin,
  }));

  const visibilityPayload = Object.entries(settings.visibility).flatMap(([roleKey, views]) =>
    views.map((viewId) => ({
      role_key: roleKey,
      view_id: viewId,
    }))
  );

  await runQuery(
    supabase.from('role_definitions').upsert(rolesPayload, { onConflict: 'key' }),
    'Impossible de sauvegarder les roles dans Supabase.'
  );

  await runQuery(
    supabase.from('role_view_access').delete().in('role_key', settings.roles.map((role) => role.key)),
    'Impossible de nettoyer les acces de roles dans Supabase.'
  );

  if (visibilityPayload.length > 0) {
    await runQuery(
      supabase.from('role_view_access').insert(visibilityPayload),
      'Impossible de sauvegarder les acces de roles dans Supabase.'
    );
  }

  saveRoleAccessSettings(settings);
  return settings;
}

export async function fetchRoleAssignableProfiles(): Promise<RoleAssignableProfile[]> {
  const rows = await runQuery<any[]>(
    supabase
      .from('profiles')
      .select('id, full_name, email, role, custom_role_key')
      .order('full_name', { ascending: true })
      .order('email', { ascending: true }),
    'Impossible de charger les utilisateurs a role personnalisable.'
  );

  return (rows || []).map((row) => ({
    id: String(row.id),
    fullName: String(row.full_name || row.email || 'Utilisateur ASTA'),
    email: String(row.email || ''),
    baseRole: String(row.role || 'student'),
    customRoleKey: row.custom_role_key ? String(row.custom_role_key) : null,
  }));
}

export async function assignCustomRoleToProfile(profileId: string, customRoleKey: string | null) {
  await runQuery(
    supabase
      .from('profiles')
      .update({ custom_role_key: customRoleKey })
      .eq('id', profileId),
    "Impossible d'attribuer le role utilisateur dans Supabase."
  );

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('asta:role-assignment-updated', { detail: { profileId, customRoleKey } }));
  }
}
