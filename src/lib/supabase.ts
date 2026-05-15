import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.warn('[supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Please configure them in your environment variables.');
}

export const supabase = createClient(supabaseUrl || 'https://invalid-project.supabase.co', supabaseAnonKey || 'invalid-anon-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  global: {
    headers: {
      'x-application-name': 'asta-training-center',
    },
  },
});

export function assertSupabaseConfigured() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase n’est pas configure. Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans votre environnement.');
  }
}

export function formatSupabaseError(error: unknown, fallback = 'Une erreur Supabase est survenue.') {
  if (error instanceof Error) {
    console.error('[supabase]', error);
    return error.message || fallback;
  }

  console.error('[supabase]', error);
  return fallback;
}

export async function runQuery<T>(query: any, fallback: string): Promise<T> {
  assertSupabaseConfigured();
  const { data, error } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, fallback));
  }
  return data;
}

const DATA_SYNC_EVENT = 'asta:data-sync';

export type AstaDataSyncReason =
  | 'enrollment_created'
  | 'enrollment_deleted'
  | 'payment_recorded'
  | 'pre_registration_approved'
  | 'pre_registration_rejected'
  | 'cash_transaction_approved'
  | 'cash_transaction_rejected'
  | 'generic';

export function emitAstaDataSync(reason: AstaDataSyncReason = 'generic') {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent(DATA_SYNC_EVENT, { detail: { reason, at: new Date().toISOString() } }));
}

export function subscribeAstaDataSync(listener: (reason: AstaDataSyncReason) => void) {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ reason?: AstaDataSyncReason }>;
    listener(custom.detail?.reason || 'generic');
  };

  window.addEventListener(DATA_SYNC_EVENT, handler as EventListener);
  return () => window.removeEventListener(DATA_SYNC_EVENT, handler as EventListener);
}
