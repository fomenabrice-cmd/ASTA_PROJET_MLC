import { supabase } from '@/src/lib/supabase';

interface PreInscriptionPayload {
  fullName: string;
  email?: string;
  phone?: string;
  pack?: string;
  session?: string;
}

interface PaymentPayload {
  studentName: string;
  email?: string;
  phone?: string;
  amount: number;
  paymentMethod?: string;
  reference?: string;
}

export interface NotificationDeliveryResult {
  ok: boolean;
  status: number;
}

async function postDelivery(url: string, payload: unknown): Promise<NotificationDeliveryResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `[notification-delivery] ${url} failed (${response.status} ${response.statusText})${details ? `: ${details}` : ''}`
    );
  }

  return { ok: true, status: response.status };
}

export async function sendPreInscriptionConfirmationEmail(payload: PreInscriptionPayload) {
  await postDelivery('/api/notifications/email/preinscription-confirmation', payload);
}

export async function sendPreInscriptionAcceptedEmail(payload: PreInscriptionPayload) {
  await postDelivery('/api/notifications/email/preinscription-accepted', payload);
}

export async function sendPaymentReceiptEmail(payload: PaymentPayload) {
  await postDelivery('/api/notifications/email/payment-receipt', payload);
}

export async function sendWhatsAppPreInscriptionConfirmation(payload: PreInscriptionPayload) {
  await postDelivery('/api/notifications/whatsapp/preinscription-confirmation', payload);
}

export async function sendWhatsAppAcceptance(payload: PreInscriptionPayload) {
  await postDelivery('/api/notifications/whatsapp/preinscription-accepted', payload);
}

export async function sendWhatsAppPaymentReceipt(payload: PaymentPayload) {
  await postDelivery('/api/notifications/whatsapp/payment-receipt', payload);
}
