import { assertSupabaseConfigured, formatSupabaseError, supabase } from '@/src/lib/supabase';
import type { InvoiceItemRecord, InvoiceRecord } from '@/src/types/asta';

type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'cancelled';

function numberValue(value: number | null | undefined) {
  return Number(value || 0);
}

function mapInvoiceItem(row: any): InvoiceItemRecord {
  return {
    id: row.id,
    centerId: row.center_id,
    invoiceId: row.invoice_id,
    description: row.description || '',
    quantity: Number(row.quantity || 0),
    unitPrice: numberValue(row.unit_price),
    total: numberValue(row.total),
  };
}

function mapInvoice(row: any): InvoiceRecord {
  return {
    id: row.id,
    centerId: row.center_id,
    studentId: row.student_id || null,
    totalAmount: numberValue(row.total_amount),
    amountPaid: numberValue(row.amount_paid),
    balance: numberValue(row.balance),
    status: (row.status || 'unpaid') as InvoiceStatus,
    isLocked: Boolean(row.is_locked),
    createdAt: row.created_at,
    items: Array.isArray(row.invoice_items) ? row.invoice_items.map(mapInvoiceItem) : [],
  };
}

async function runQuery<T>(query: any, fallback: string): Promise<T> {
  assertSupabaseConfigured();
  const { data, error } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, fallback));
  }
  return data;
}

export async function getInvoices(params?: { studentId?: string; status?: InvoiceStatus; limit?: number }) {
  let query = supabase
    .from('invoices')
    .select('*, invoice_items(*)')
    .order('created_at', { ascending: false })
    .limit(params?.limit || 100);

  if (params?.studentId) {
    query = query.eq('student_id', params.studentId);
  }
  if (params?.status) {
    query = query.eq('status', params.status);
  }

  const data = await runQuery<any[]>(query, 'Impossible de charger les factures.');
  return (data || []).map(mapInvoice);
}

export async function createInvoice(input: {
  studentId?: string | null;
  status?: InvoiceStatus;
  isLocked?: boolean;
  items: Array<{ description: string; quantity: number; unitPrice: number }>;
}) {
  const computedTotal = input.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );

  const invoice = await runQuery<any>(
    supabase
      .from('invoices')
      .insert({
        student_id: input.studentId || null,
        total_amount: computedTotal,
        amount_paid: 0,
        balance: computedTotal,
        status: input.status || 'unpaid',
        is_locked: Boolean(input.isLocked),
      })
      .select('*')
      .single(),
    'Impossible de creer la facture.'
  );

  if (input.items.length > 0) {
    await runQuery(
      supabase.from('invoice_items').insert(
        input.items.map((item) => ({
          invoice_id: invoice.id,
          description: item.description,
          quantity: Number(item.quantity || 0),
          unit_price: Number(item.unitPrice || 0),
          total: Number(item.quantity || 0) * Number(item.unitPrice || 0),
        }))
      ),
      'Impossible de creer les lignes de facture.'
    );
  }

  const withItems = await runQuery<any>(
    supabase.from('invoices').select('*, invoice_items(*)').eq('id', invoice.id).single(),
    'Impossible de relire la facture.'
  );

  return mapInvoice(withItems);
}

export async function addPayment(input: {
  invoiceId: string;
  amount: number;
  method: 'cash' | 'mobile_money' | 'bank_transfer' | 'card' | 'other';
  enrollmentId?: string;
  studentId?: string;
  reference?: string;
  notes?: string;
  validateNow?: boolean;
}) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw new Error(formatSupabaseError(userError, 'Session utilisateur indisponible.'));
  }

  await runQuery(
    supabase.from('payments').insert({
      invoice_id: input.invoiceId,
      enrollment_id: input.enrollmentId || null,
      student_id: input.studentId || null,
      amount: Number(input.amount || 0),
      payment_method: input.method,
      reference: input.reference || null,
      notes: input.notes || null,
      recorded_by: user?.id || null,
      validated_by: input.validateNow ? user?.id || null : null,
      validated_at: input.validateNow ? new Date().toISOString() : null,
    }),
    'Impossible d enregistrer le paiement.'
  );
}

export async function lockInvoice(invoiceId: string) {
  await runQuery(
    supabase.from('invoices').update({ is_locked: true }).eq('id', invoiceId),
    'Impossible de verrouiller la facture.'
  );
}

