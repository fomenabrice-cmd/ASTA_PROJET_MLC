import type { AppUserRole } from '@/src/types/internship';
import { supabase } from './supabase';

interface RequestOptions extends RequestInit {
  role?: AppUserRole;
}

export async function apiRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { role: _role, headers, body, ...rest } = options;

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  const response = await fetch(url, {
    ...rest,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    body,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `API request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return (await response.text()) as T;
  }

  return response.json() as Promise<T>;
}
