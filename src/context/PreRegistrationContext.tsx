import React, { createContext, useContext, ReactNode, useCallback } from 'react';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { approvePreRegistration, fetchPreRegistrations, rejectPreRegistration, assertUserEmailAvailable } from '@/src/services/astaService';
import {
  sendPreInscriptionAcceptedEmail,
  sendWhatsAppAcceptance,
} from '@/src/services/notificationDeliveryService';
import { submitPublicPreRegistration } from '@/src/services/publicRegistrationService';

export interface PreRegistration {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  socialStatus: string;
  city: string;
  neighborhood: string;
  pack: string;
  softwareUsed: string[];
  preferredSchedule: string;
  session: string;
  documentUrl?: string;
  status: 'pending' | 'accepted' | 'rejected';
  preRegisteredAt: string;
  processedAt?: string;
  processedBy?: string;
  processingAction?: 'accepted' | 'rejected';
  rejectionReason?: string;
  linkedStudentId?: string;
  createdAt: string;
  updatedAt: string;
}

interface PreRegistrationContextType {
  applications: PreRegistration[];
  pendingApplications: PreRegistration[];
  historicalApplications: PreRegistration[];
  loading: boolean;
  error: string | null;
  submitApplication: (app: {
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
    session: string;
    selectedSessionId?: string;
  }) => Promise<{ warningMessage: string | null }>;
  acceptApplication: (id: string, processedBy: string) => Promise<string | null>;
  rejectApplication: (id: string, processedBy: string, rejectionReason?: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const PreRegistrationContext = createContext<PreRegistrationContextType | undefined>(undefined);

function reportNotificationFailure(label: string, error: unknown) {
  console.warn(`[pre-registration] ${label} notification failed`, error);
}

function parseAddressParts(address: string) {
  const [city = '', ...rest] = String(address || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    city,
    neighborhood: rest.join(', '),
  };
}

function mapSupabasePreRegistration(row: Awaited<ReturnType<typeof fetchPreRegistrations>>[number]): PreRegistration {
  const fallbackAddress = parseAddressParts(row.address);

  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    socialStatus: row.educationLevel || row.profession || 'Non renseigne',
    city: row.city || fallbackAddress.city,
    neighborhood: row.neighborhood || fallbackAddress.neighborhood,
    pack: row.selectedTrainingTitle || 'Formation non selectionnee',
    softwareUsed: row.softwareUsed || [],
    preferredSchedule: row.preferredSchedule || '',
    session: row.selectedSessionName || 'Session non selectionnee',
    status: row.status,
    preRegisteredAt: row.submittedAt,
    processedAt: row.reviewedAt || undefined,
    processedBy: row.reviewedBy || undefined,
    processingAction: row.status === 'accepted' ? 'accepted' : row.status === 'rejected' ? 'rejected' : undefined,
    rejectionReason: row.status === 'rejected' ? row.reviewNote : undefined,
    linkedStudentId: row.linkedStudentId || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const PreRegistrationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { data, loading, error, refresh } = useAsyncData<Awaited<ReturnType<typeof fetchPreRegistrations>>>(fetchPreRegistrations);

  const submitApplication = useCallback<PreRegistrationContextType['submitApplication']>(async (newApp) => {
    await assertUserEmailAvailable(newApp.email);

    const result = await submitPublicPreRegistration({
      fullName: newApp.fullName,
      email: newApp.email,
      phone: newApp.phone,
      socialStatus: newApp.socialStatus,
      city: newApp.city,
      neighborhood: newApp.neighborhood,
      pack: newApp.pack,
      packId: newApp.packId,
      softwareUsed: newApp.softwareUsed,
      preferredSchedule: newApp.preferredSchedule,
      selectedSessionId: newApp.selectedSessionId,
    });

    await refresh();
    return { warningMessage: result.warningMessage };
  }, [refresh]);

  const acceptApplication = useCallback<PreRegistrationContextType['acceptApplication']>(async (id) => {
    const result = await approvePreRegistration(id);
    const submitted = (data || []).find((item) => item.id === id);

    if (submitted) {
      void sendPreInscriptionAcceptedEmail({
        fullName: submitted.fullName,
        email: submitted.email,
        phone: submitted.phone,
        pack: submitted.selectedTrainingTitle,
        session: submitted.selectedSessionName,
      }).catch((error) => reportNotificationFailure('email acceptance', error));

      void sendWhatsAppAcceptance({
        fullName: submitted.fullName,
        email: submitted.email,
        phone: submitted.phone,
        pack: submitted.selectedTrainingTitle,
        session: submitted.selectedSessionName,
      }).catch((error) => reportNotificationFailure('whatsapp acceptance', error));
    }

    await refresh();
    return result.student_id || null;
  }, [data, refresh]);

  const rejectApplication = useCallback<PreRegistrationContextType['rejectApplication']>(async (id, _processedBy, rejectionReason = '') => {
    await rejectPreRegistration(id, rejectionReason);
    await refresh();
  }, [refresh]);

  const applications = (data || []).map(mapSupabasePreRegistration);

  return (
    <PreRegistrationContext.Provider
      value={{
        applications,
        pendingApplications: applications.filter((application) => application.status === 'pending'),
        historicalApplications: applications.filter((application) => application.status !== 'pending'),
        loading,
        error,
        submitApplication,
        acceptApplication,
        rejectApplication,
        refresh: async () => {
          await refresh();
        },
      }}
    >
      {children}
    </PreRegistrationContext.Provider>
  );
};

export const usePreRegistration = () => {
  const context = useContext(PreRegistrationContext);
  if (!context) {
    throw new Error('usePreRegistration must be used within PreRegistrationProvider');
  }
  return context;
};
