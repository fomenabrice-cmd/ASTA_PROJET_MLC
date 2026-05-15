import { apiRequest } from '@/src/lib/api';

export interface PublicRegistrationSessionOption {
  id: string;
  name: string;
  trainingId: string;
  preferredSchedule: string;
  status: 'draft' | 'open' | 'ongoing' | 'completed' | 'cancelled';
  startDate: string;
  endDate: string;
}

export interface SubmitPublicPreRegistrationInput {
  fullName: string;
  email: string;
  phone: string;
  socialStatus: string;
  city: string;
  neighborhood: string;
  pack: string;
  packId: string;
  softwareUsed: string[];
  preferredSchedule: string;
  selectedSessionId?: string;
}

export interface SubmitPublicPreRegistrationResult {
  ok: boolean;
  preRegistrationId: string | null;
  selectedSessionId: string | null;
  selectedSessionName: string | null;
  warningMessage: string | null;
}

interface PublicSessionsResponse {
  ok: boolean;
  sessions: PublicRegistrationSessionOption[];
}

export async function fetchPublicRegistrationSessions(trainingId?: string): Promise<PublicRegistrationSessionOption[]> {
  const query = trainingId ? `?trainingId=${encodeURIComponent(trainingId)}` : '';
  const response = await apiRequest<PublicSessionsResponse>(`/api/public/sessions${query}`);
  return response.sessions || [];
}

export async function submitPublicPreRegistration(
  payload: SubmitPublicPreRegistrationInput
): Promise<SubmitPublicPreRegistrationResult> {
  const result = await apiRequest<SubmitPublicPreRegistrationResult>('/api/public/pre-registrations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!result?.ok || !result.preRegistrationId) {
    throw new Error("La pre-inscription n'a pas ete confirmee par la base de donnees.");
  }

  return result;
}
