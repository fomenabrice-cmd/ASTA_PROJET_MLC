import React, { createContext, useContext, ReactNode, useCallback, useEffect } from 'react';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { fetchEnrollments, fetchStudents, recordPayment } from '@/src/services/astaService';
import { subscribeAstaDataSync } from '@/src/lib/supabase';

export interface PaymentRecord {
  id: string;
  amount: number;
  date: string;
  type: 'registration' | 'tuition';
  method: string;
}

export interface PaymentDeadline {
  id: string;
  dueDate: string;
  amount: number;
  status: 'paid' | 'pending' | 'partial';
}

export interface RegistrationPayment {
  studentId: string;
  studentName: string;
  email?: string;
  phone?: string;
  amount: number;
  status: 'paid' | 'pending';
  paymentDate?: string;
  receiptId?: string;
  validationDate?: string;
  sessionStart?: string;
  sessionEnd?: string;
  selectedSession?: string;
  packName?: string;
  packPrice?: number;
  durationMonths?: number;
  totalTuitionPaid?: number;
  currentMonth?: number;
  joinedAt?: string;
  sourcePreRegistrationId?: string;
  paymentHistory: PaymentRecord[];
  deadlines: PaymentDeadline[];
}

export interface AcceptedPreRegistrationPayload {
  preRegistrationId: string;
  fullName: string;
  email: string;
  phone: string;
  pack: string;
  session: string;
  acceptedAt: string;
}

interface RegistrationContextType {
  payments: RegistrationPayment[];
  loading: boolean;
  error: string | null;
  collectPayment: (studentId: string) => Promise<void>;
  collectTuition: (studentId: string, amount: number) => Promise<void>;
  assignStudentToSession: (studentId: string, session: { id?: string; trainingId?: string; name: string; startDate: string; endDate: string; packName?: string }) => Promise<void>;
  removeStudentFromSession: (studentId: string) => Promise<void>;
  upsertFromPreRegistration: (application: AcceptedPreRegistrationPayload) => Promise<string>;
  isRegistrationPaid: (studentId: string) => boolean;
  isStudentBlocked: (studentId: string) => boolean;
  getRegistrationStats: () => {
    totalCollected: number;
    totalPending: number;
    paidCount: number;
    pendingCount: number;
      totalTuitionCollected: number;
  };
  refresh: () => Promise<void>;
}

const RegistrationContext = createContext<RegistrationContextType | undefined>(undefined);
const REGISTRATION_FEE = 15000;

function addMonths(baseDate: string, offset: number) {
  const base = new Date(baseDate);
  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString();
  }
  const next = new Date(base);
  next.setMonth(next.getMonth() + offset);
  return next.toISOString();
}

function toMonths(durationValue?: number, durationUnit?: 'days' | 'weeks' | 'months') {
  const value = Math.max(1, Number(durationValue || 0));
  if (durationUnit === 'days') {
    return Math.max(1, Math.ceil(value / 30));
  }
  if (durationUnit === 'weeks') {
    return Math.max(1, Math.ceil(value / 4));
  }
  return value;
}

function buildRegistrationPayments(students: any[], enrollments: any[]): RegistrationPayment[] {
  const studentMap = new Map<string, any>(students.map((student) => [student.id, student]));
  return enrollments.map((enrollment) => {
    const student = studentMap.get(enrollment.studentId);
    const registrationFee = Number(enrollment.registrationFee || 0);
    const tuitionFee = Number(enrollment.tuitionFee || 0);
    const payments = [...(enrollment.payments || [])].sort(
      (left, right) => new Date(left.paymentDate).getTime() - new Date(right.paymentDate).getTime()
    );

    let registrationRemaining = Math.max(0, registrationFee);
    let registrationPaid = 0;
    let tuitionPaid = 0;

    const paymentHistory: PaymentRecord[] = payments.map((payment: any) => {
      const note = String(payment.notes || '').toLowerCase();
      const amount = Number(payment.amount || 0);
      const explicitRegistration = note.includes('inscription');
      const explicitTuition = note.includes('scolarite') || note.includes('formation') || note.includes('tuition');

      let type: PaymentRecord['type'] = 'tuition';

      if (explicitRegistration) {
        type = 'registration';
      } else if (explicitTuition) {
        type = 'tuition';
      } else if (registrationRemaining > 0) {
        type = 'registration';
      }

      if (type === 'registration') {
        const appliedToRegistration = Math.min(amount, registrationRemaining);
        registrationPaid += appliedToRegistration;
        registrationRemaining = Math.max(0, registrationRemaining - appliedToRegistration);
        if (amount > appliedToRegistration) {
          tuitionPaid += amount - appliedToRegistration;
        }
      } else {
        tuitionPaid += amount;
      }

      return {
        id: payment.id,
        amount,
        date: payment.paymentDate,
        type,
        method: payment.paymentMethod,
      };
    });

    const isRegistrationPaid = registrationFee > 0 && registrationPaid >= registrationFee;
    const durationMonths = toMonths(enrollment.trainingDurationValue, enrollment.trainingDurationUnit);
    const trancheAmount = tuitionFee > 0 ? Math.ceil(tuitionFee / durationMonths) : 0;
    const effectiveCurrentMonth =
      tuitionFee <= 0
        ? 0
        : Math.max(1, Math.ceil(Math.max(0, tuitionPaid) / Math.max(1, tuitionFee)));

    let tuitionRemainingForDeadlines = Math.max(0, tuitionPaid);
    const tuitionDeadlines: PaymentDeadline[] = Array.from({ length: durationMonths }, (_, index) => {
      const dueAmount = index === durationMonths - 1 ? Math.max(0, tuitionFee - trancheAmount * index) : trancheAmount;
      const paidForThisDeadline = Math.min(tuitionRemainingForDeadlines, dueAmount);
      tuitionRemainingForDeadlines = Math.max(0, tuitionRemainingForDeadlines - paidForThisDeadline);
      return {
        id: `deadline-${enrollment.id}-${index + 1}`,
        dueDate: addMonths(enrollment.enrollmentDate, index),
        amount: dueAmount,
        status: paidForThisDeadline >= dueAmount ? 'paid' : paidForThisDeadline > 0 ? 'partial' : 'pending',
      };
    });

    return {
      studentId: enrollment.studentId,
      studentName: student?.fullName || 'Eleve ASTA',
      email: student?.email,
      phone: student?.phone,
      amount: registrationFee,
      status: isRegistrationPaid ? 'paid' : 'pending',
      paymentDate: paymentHistory[0]?.date?.slice(0, 10),
      receiptId: payments[0]?.reference,
      validationDate: isRegistrationPaid ? paymentHistory[paymentHistory.length - 1]?.date : undefined,
      sessionStart: undefined,
      sessionEnd: undefined,
      selectedSession: enrollment.sessionName,
      packName: enrollment.trainingTitle,
      packPrice: tuitionFee,
      durationMonths,
      totalTuitionPaid: tuitionPaid,
      currentMonth: effectiveCurrentMonth,
      joinedAt: student?.createdAt,
      sourcePreRegistrationId: student?.sourcePreRegistrationId,
      paymentHistory,
      deadlines: tuitionDeadlines,
    };
  });
}

export const RegistrationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const loader = useCallback(async () => {
    const [students, enrollments] = await Promise.all([fetchStudents(), fetchEnrollments()]);
    return buildRegistrationPayments(students, enrollments);
  }, []);
  const { data, loading, error, refresh } = useAsyncData<RegistrationPayment[]>(loader);

  useEffect(() => {
    const unsubscribe = subscribeAstaDataSync((reason) => {
      if (
        reason === 'enrollment_created' ||
        reason === 'enrollment_deleted' ||
        reason === 'payment_recorded' ||
        reason === 'pre_registration_approved'
      ) {
        void refresh();
      }
    });
    return unsubscribe;
  }, [refresh]);

  const payments = data || [];

  const collectPayment = useCallback<RegistrationContextType['collectPayment']>(async (studentId) => {
    const target = payments.find((payment) => payment.studentId === studentId);
    if (!target) {
      return;
    }
    const remainingRegistration = Math.max(target.amount - target.paymentHistory.filter((item) => item.type === 'registration').reduce((sum, item) => sum + item.amount, 0), 0);
    if (remainingRegistration <= 0) {
      return;
    }
    const enrollment = (await fetchEnrollments()).find((item) => item.studentId === studentId);
    if (!enrollment) {
      return;
    }
    await recordPayment({ enrollmentId: enrollment.id, amount: remainingRegistration, paymentMethod: 'cash', notes: 'Paiement inscription' });
    await refresh();
  }, [payments, refresh]);

  const collectTuition = useCallback<RegistrationContextType['collectTuition']>(async (studentId, amount) => {
    const enrollment = (await fetchEnrollments()).find((item) => item.studentId === studentId);
    if (!enrollment) {
      return;
    }
    await recordPayment({ enrollmentId: enrollment.id, amount, paymentMethod: 'cash', notes: 'Paiement scolarite' });
    await refresh();
  }, [refresh]);

  const assignStudentToSession = useCallback<RegistrationContextType['assignStudentToSession']>(async () => {
    await refresh();
  }, [refresh]);

  const removeStudentFromSession = useCallback<RegistrationContextType['removeStudentFromSession']>(async () => {
    await refresh();
  }, [refresh]);

  const upsertFromPreRegistration = useCallback<RegistrationContextType['upsertFromPreRegistration']>(async () => {
    await refresh();
    return '';
  }, [refresh]);

  const isRegistrationPaid = (studentId: string) => payments.find((item) => item.studentId === studentId)?.status === 'paid';

  const isStudentBlocked = (studentId: string) => {
    const payment = payments.find((item) => item.studentId === studentId);
    if (!payment || payment.status !== 'paid') {
      return true;
    }
    const firstOpenDeadline = payment.deadlines.find((deadline) => deadline.status !== 'paid');
    return firstOpenDeadline?.status === 'partial' || firstOpenDeadline?.status === 'pending';
  };

  const getRegistrationStats = () => {
    const paid = payments.filter((payment) => payment.status === 'paid');
    const pending = payments.filter((payment) => payment.status === 'pending');
    const totalTuition = payments.reduce((sum, payment) => sum + (payment.totalTuitionPaid || 0), 0);

    return {
      totalCollected: paid.length * REGISTRATION_FEE,
      totalPending: pending.length * REGISTRATION_FEE,
      paidCount: paid.length,
      pendingCount: pending.length,
      totalTuitionCollected: totalTuition,
    };
  };

  return (
    <RegistrationContext.Provider
      value={{
        payments,
        loading,
        error,
        collectPayment,
        collectTuition,
        assignStudentToSession,
        removeStudentFromSession,
        upsertFromPreRegistration,
        isRegistrationPaid,
        isStudentBlocked,
        getRegistrationStats,
        refresh: async () => {
          await refresh();
        },
      }}
    >
      {children}
    </RegistrationContext.Provider>
  );
};

export const useRegistration = () => {
  const context = useContext(RegistrationContext);
  if (!context) {
    throw new Error('useRegistration must be used within RegistrationProvider');
  }
  return context;
};
