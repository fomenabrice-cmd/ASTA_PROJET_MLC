import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('invalid') || supabaseAnonKey.includes('invalid')) {
  throw new Error('CRITICAL ERROR: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.');
}

export const isSupabaseConfigured = true;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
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

function getSupabaseErrorText(error: unknown) {
  if (error instanceof Error) {
    return `${error.name} ${error.message}`;
  }

  if (error && typeof error === 'object') {
    const maybeError = error as { message?: unknown; details?: unknown; code?: unknown };
    return [maybeError.message, maybeError.details, maybeError.code]
      .filter((value): value is string => typeof value === 'string')
      .join(' ');
  }

  return String(error || '');
}

function isSupabaseNetworkError(error: unknown) {
  const signature = getSupabaseErrorText(error).toLowerCase();
  return (
    signature.includes('failed to fetch') ||
    signature.includes('fetch failed') ||
    signature.includes('networkerror') ||
    signature.includes('name_not_resolved') ||
    signature.includes('err_name_not_resolved') ||
    signature.includes('authretryablefetcherror')
  );
}

export function formatSupabaseError(error: unknown, fallback = 'Une erreur Supabase est survenue.') {
  if (isSupabaseNetworkError(error)) {
    console.warn('[supabase/network]', getSupabaseErrorText(error));
    return 'Impossible de joindre Supabase. Verifiez VITE_SUPABASE_URL, votre connexion internet et que le projet Supabase est actif.';
  }

  if (error instanceof Error) {
    console.error('[supabase]', error);
    return error.message || fallback;
  }

  console.error('[supabase]', error);
  return fallback;
}

export interface SupabaseConnectionTestResult {
  ok: boolean;
  message: string;
  details?: string;
  checkedAt: string;
}

export function getSupabaseHost() {
  try {
    return new URL(supabaseUrl).host;
  } catch {
    return supabaseUrl || 'URL Supabase manquante';
  }
}

export async function testSupabaseConnection(): Promise<SupabaseConnectionTestResult> {
  const checkedAt = new Date().toISOString();

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('invalid') || supabaseAnonKey.includes('invalid')) {
    return {
      ok: false,
      message: 'Configuration Supabase incomplete.',
      details: 'Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans le fichier .env, puis redemarrez le serveur.',
      checkedAt,
    };
  }

  let healthUrl: string;
  try {
    healthUrl = new URL('/auth/v1/health', supabaseUrl).toString();
  } catch {
    return {
      ok: false,
      message: 'URL Supabase invalide.',
      details: `Valeur recue: ${supabaseUrl}`,
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(healthUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: supabaseAnonKey,
      },
      signal: controller.signal,
    });

    if (response.ok) {
      return {
        ok: true,
        message: 'Connexion Supabase OK.',
        details: `${getSupabaseHost()} repond correctement.`,
        checkedAt,
      };
    }

    return {
      ok: false,
      message: `Supabase repond avec le statut ${response.status}.`,
      details: response.status === 401 || response.status === 403
        ? 'Le serveur est joignable, mais la cle publique semble refusee.'
        : 'Le serveur est joignable, mais le test Auth ne passe pas.',
      checkedAt,
    };
  } catch (error) {
    const cause = error instanceof Error ? error : new Error(String(error));
    const aborted = cause.name === 'AbortError';
    return {
      ok: false,
      message: aborted ? 'Supabase ne repond pas dans le delai attendu.' : 'Impossible de joindre Supabase.',
      details: aborted
        ? 'Le test a depasse 10 secondes.'
        : `Verifiez que ${getSupabaseHost()} existe, que le projet est actif et que votre connexion internet fonctionne.`,
      checkedAt,
    };
  } finally {
    window.clearTimeout(timeout);
  }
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
