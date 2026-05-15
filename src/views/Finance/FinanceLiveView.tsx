import React, { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowDownRight, ArrowUpRight, CheckCircle, CreditCard, Download, FileText, History, Minus, Plus, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { cn, formatFCFA } from '@/src/lib/utils';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { useNotifications } from '@/src/context/NotificationContext';
import {
  approveCashTransaction,
  createCashTransaction,
  fetchCashBalance,
  fetchCashTransactionInvoiceData,
  fetchCashTransactions,
  fetchEnrollmentsForFinance,
  fetchFinanceMonthlyRevenue,
  fetchFinanceOverview,
  fetchFinanceRecentTransactions,
  fetchMyProfile,
  recordPayment,
  rejectCashTransaction,
} from '@/src/services/astaService';
import type { CashBalanceRecord, CashTransactionRecord, EnrollmentRecord, PaymentRecord, StudentRecord } from '@/src/types/asta';
import { CashTransactionInvoiceA4 } from '@/src/components/Finance/CashTransactionInvoiceA4';
import { AnimatedBalance } from '@/src/components/Finance/AnimatedBalance';
import { CashTransactionModal } from '@/src/components/Finance/CashTransactionModal';
import { CashValidationModal } from '@/src/components/Finance/CashValidationModal';

type TabType = 'caisse' | 'revenus' | 'dettes' | 'benefice';
type InvoiceType = 'registration' | 'tuition';

interface InvoiceTarget {
  enrollment: EnrollmentRecord;
  type: InvoiceType;
}

interface SelectedTransactionData {
  transaction: PaymentRecord;
  enrollment: EnrollmentRecord;
  student: StudentRecord;
  allPayments: PaymentRecord[];
  summary: {
    totalDue: number;
    paidBefore: number;
    paidNow: number;
    balanceAfter: number;
  };
}

type PaymentModalState =
  | {
      type: 'registration';
      enrollment: EnrollmentRecord;
      amount: number;
    }
  | {
      type: 'advance';
      enrollment: EnrollmentRecord;
      amount: number;
    };

interface SuccessPopupState {
  title: string;
  message: string;
  amount?: number;
  celebrate?: boolean;
}

export const FinanceLiveView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { addNotification } = useNotifications();
  
  const formatDate = (date?: string) => {
    if (!date) return '-';
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return '-';
    return parsed.toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'fr-FR');
  };

  const loader = useCallback(async () => {
    const [enrollments, overview, monthlyData, recentTransactions, cashTransactions, cashBalance, myProfile] = await Promise.all([
      fetchEnrollmentsForFinance(),
      fetchFinanceOverview(),
      fetchFinanceMonthlyRevenue(6),
      fetchFinanceRecentTransactions(20),
      fetchCashTransactions(),
      fetchCashBalance(),
      fetchMyProfile(),
    ]);
    return { enrollments, overview, monthlyData, recentTransactions, cashTransactions, cashBalance, myProfile };
  }, []);

  const { data, loading, error, refresh } = useAsyncData(loader);
  const [activeTab, setActiveTab] = useState<TabType>('caisse');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [tuitionPayments, setTuitionPayments] = useState<Record<string, string>>({});
  const [invoiceTarget, setInvoiceTarget] = useState<InvoiceTarget | null>(null);
  const [selectedTxData, setSelectedTxData] = useState<SelectedTransactionData | null>(null);
  const [loadingTx, setLoadingTx] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<PaymentModalState | null>(null);
  const [successPopup, setSuccessPopup] = useState<SuccessPopupState | null>(null);

  // Cash Management State
  const [showCashModal, setShowCashModal] = useState<'in' | 'out' | null>(null);
  const [selectedCashTx, setSelectedCashTx] = useState<CashTransactionRecord | null>(null);
  const [lastBalanceChange, setLastBalanceChange] = useState<{ amount: number; type: 'in' | 'out' } | null>(null);

  const enrollments = data?.enrollments || [];
  const myProfile = data?.myProfile;
  const isAdmin = myProfile?.role === 'admin';

  const allPayments = useMemo(() => {
    const payments = (data?.recentTransactions || []).map(p => ({ ...p, source: 'payment' as const }));
    const cash = (data?.cashTransactions || []).map(c => ({
      paymentId: c.id,
      paymentDate: c.createdAt,
      amount: c.amount,
      paymentMethod: c.paymentMethod,
      studentName: c.personName || t('common.roles.student'),
      trainingTitle: c.label,
      source: 'cash' as const,
      status: c.status,
      type: c.type,
      raw: c
    }));

    return [...payments, ...cash].sort((a, b) => 
      new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    );
  }, [data, t]);

  const totals = useMemo(() => {
    // 1. Sum standard payments from enrollments (overview already provides this)
    const totalPayments = data?.overview.totalCollected || 0;
    
    // 2. Aggregate manual cash transactions by type
    const cashIn = (data?.cashTransactions || [])
      .filter(tx => tx.type === 'in' && tx.status === 'approved')
      .reduce((sum, tx) => sum + (tx.amount || 0), 0);
      
    const cashOut = (data?.cashTransactions || [])
      .filter(tx => tx.type === 'out' && tx.status === 'approved')
      .reduce((sum, tx) => sum + (tx.amount || 0), 0);

    const totalCollected = totalPayments + cashIn;
    const totalExpenses = cashOut;
    const currentBalance = totalCollected - totalExpenses;

    const totalInvoiced = data?.overview.totalInvoiced || 0;
    const totalBalanceDue = data?.overview.totalBalanceDue || 0;
    const paidCount = data?.overview.paidCount || 0;
    const pendingCount = data?.overview.pendingCount || 0;

    return { 
      totalCollected, 
      totalExpenses, 
      currentBalance, 
      totalInvoiced, 
      totalBalanceDue, 
      paidCount, 
      pendingCount 
    };
  }, [data]);

  const monthlyData = useMemo(() => {
    return (data?.monthlyData || []).map((point) => ({
      name: new Date(point.monthStart).toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'fr-FR', { month: 'short' }).replace('.', ''),
      income: point.income,
      expenses: point.expenses,
    }));
  }, [data, i18n.language]);

  const financeCards = [
    { id: 'caisse', title: t('settings.views.finance'), value: totals.currentBalance, trend: t('finance.stats.movements', { count: allPayments.length }), icon: Wallet, color: 'text-blue-600', bg: 'bg-blue-50' },
    { id: 'revenus', title: t('finance.stats.total_revenue'), value: totals.totalCollected, trend: t('finance.stats.paid_files', { count: totals.paidCount }), icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { id: 'dettes', title: t('finance.stats.pending_payments'), value: totals.totalBalanceDue, trend: t('finance.stats.pending_files', { count: totals.pendingCount }), icon: CreditCard, color: 'text-red-600', bg: 'bg-red-50' },
    { id: 'benefice', title: t('finance.stats.net_balance'), value: totals.totalCollected - totals.totalBalanceDue, trend: t('finance.stats.net_desc'), icon: Wallet, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ] as const;

  const pushPaymentNotifications = (enrollment: EnrollmentRecord, amount: number, title: string, message: string, celebrate = false) => {
    if (myProfile?.id) {
      addNotification({
        title,
        message,
        type: 'success',
        targetView: 'finance',
        eventType: 'payment_recorded',
        userId: myProfile.id,
        roles: ['admin', 'secretary'],
        metadata: { celebrate, amount },
      });
    }

    if (enrollment.studentProfileId) {
      addNotification({
        title: t('finance.revenue.record_advance'),
        message,
        type: 'success',
        targetView: 'finance',
        eventType: 'payment_recorded',
        userId: enrollment.studentProfileId,
        roles: ['student'],
        metadata: { celebrate, amount },
      });
    }
  };

  const handleRegistrationPayment = async (enrollment: EnrollmentRecord, amountOverride?: number) => {
    const registrationPaid = Math.min(enrollment.amountPaid, enrollment.registrationFee);
    const amount = amountOverride ?? Math.max(enrollment.registrationFee - registrationPaid, 0);
    if (amount <= 0) return;

    setSubmittingId(enrollment.id);
    setActionError(null);
    try {
      await recordPayment({
        enrollmentId: enrollment.id,
        amount,
        paymentMethod: 'cash',
        notes: t('validations.payment_registration'),
      });
      const message = t('finance.revenue.payment_success', { amount: formatFCFA(amount), name: enrollment.studentName || t('common.roles.student') });
      pushPaymentNotifications(enrollment, amount, t('finance.revenue.registration_paid'), message, false);
      setSuccessPopup({
        title: t('finance.status.paid'),
        message,
        amount,
      });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('validations.errors.payment_failed'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleTuitionAdvance = async (enrollment: EnrollmentRecord, amountOverride?: number) => {
    const amount = amountOverride ?? parseInt(tuitionPayments[enrollment.id] || '', 10);
    if (Number.isNaN(amount) || amount <= 0) return;

    setSubmittingId(enrollment.id);
    setActionError(null);
    try {
      await recordPayment({
        enrollmentId: enrollment.id,
        amount,
        paymentMethod: 'cash',
        notes: t('validations.payment_tuition'),
      });
      const message = t('finance.revenue.advance_success', { amount: formatFCFA(amount), name: enrollment.studentName || t('common.roles.student') });
      pushPaymentNotifications(enrollment, amount, t('finance.revenue.record_advance'), message, true);
      setSuccessPopup({
        title: t('common.actions.confirm'),
        message,
        amount,
        celebrate: true,
      });
      setTuitionPayments((prev) => ({ ...prev, [enrollment.id]: '' }));
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('validations.errors.advance_failed'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleTxClick = async (tx: any) => {
    if (tx.source === 'cash') {
      if (isAdmin && tx.status === 'pending') setSelectedCashTx(tx.raw);
      return;
    }
    setLoadingTx(tx.paymentId);
    try {
      const txData = await fetchCashTransactionInvoiceData(tx.paymentId);
      setSelectedTxData(txData);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('finance.errors.invoice_details_failed'));
    } finally {
      setLoadingTx(null);
    }
  };

  const handleCreateCashTx = async (formData: any) => {
    try {
      await createCashTransaction(formData);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('finance.errors.create_failed'));
    }
  };

  const handleApproveCashTx = async (id: string) => {
    try {
      const tx = data?.cashTransactions.find(t => t.id === id);
      if (tx) {
        setLastBalanceChange({ amount: tx.amount, type: tx.type });
        setTimeout(() => setLastBalanceChange(null), 4000);
      }
      await approveCashTransaction(id);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('finance.errors.approve_failed'));
    }
  };

  const handleRejectCashTx = async (id: string) => {
    try {
      await rejectCashTransaction(id);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('finance.errors.reject_failed'));
    }
  };

  const renderCaisse = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <AnimatedBalance 
            value={totals.currentBalance} 
            lastChange={lastBalanceChange}
          />
        </div>
        <div className="flex gap-3">
          <Button 
            onClick={() => setShowCashModal('in')}
            className="h-12 gap-2 rounded-2xl bg-emerald-600 px-6 font-black uppercase tracking-widest text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-95 transition-all"
          >
            <Plus size={20} /> {t('finance.actions.in')}
          </Button>
          <Button 
            onClick={() => setShowCashModal('out')}
            className="h-12 gap-2 rounded-2xl bg-rose-600 px-6 font-black uppercase tracking-widest text-white shadow-lg shadow-rose-100 hover:bg-rose-700 active:scale-95 transition-all"
          >
            <Minus size={20} /> {t('finance.actions.out')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-lg bg-emerald-50 p-2"><ArrowUpRight className="text-emerald-600" size={24} /></div>
            </div>
            <p className="text-xs font-black uppercase tracking-widest text-slate-500">{t('finance.stats.total_in')}</p>
            <h3 className="mt-1 text-2xl font-black text-emerald-600">+{totals.totalCollected.toLocaleString()} F</h3>
            <p className="mt-2 text-[10px] text-slate-400">{t('finance.stats.total_in_desc')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-lg bg-red-50 p-2"><ArrowDownRight className="text-red-600" size={24} /></div>
            </div>
            <p className="text-xs font-black uppercase tracking-widest text-slate-500">{t('finance.stats.total_out')}</p>
            <h3 className="mt-1 text-2xl font-black text-red-600">-{totals.totalExpenses.toLocaleString()} F</h3>
            <p className="mt-2 text-[10px] text-slate-400">{t('finance.stats.total_out_desc')}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div><CardTitle className="text-lg font-black uppercase tracking-tight">{t('finance.journal.title')}</CardTitle><CardDescription>{t('finance.journal.subtitle')}</CardDescription></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {allPayments.map((tx: any) => (
              <div key={tx.paymentId} onClick={() => handleTxClick(tx)} className={cn("flex items-center justify-between rounded-xl border border-transparent p-3 transition-all cursor-pointer group", loadingTx === tx.paymentId ? "opacity-50 pointer-events-none" : "hover:border-slate-200 hover:bg-slate-50 hover:shadow-sm")}>
                <div className="flex items-center gap-4">
                  <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl transition-colors", tx.type === 'out' ? "bg-rose-100 text-rose-600 group-hover:bg-rose-600 group-hover:text-white" : "bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white")}>
                    {tx.type === 'out' ? <ArrowDownRight size={20} /> : <ArrowUpRight size={20} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 group-hover:text-[#1e40af] transition-colors">{tx.studentName} - {tx.trainingTitle}</p>
                      {tx.source === 'cash' && <span className={cn("rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-widest", tx.status === 'approved' ? "bg-emerald-100 text-emerald-600" : tx.status === 'rejected' ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600")}>{tx.status}</span>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-[10px] font-medium text-slate-400">{formatDate(tx.paymentDate)}</span>
                      <span className="h-1 w-1 rounded-full bg-slate-200" />
                      <span className="text-[10px] font-bold uppercase text-slate-400">{tx.paymentMethod}</span>
                      {loadingTx === tx.paymentId && <><span className="h-1 w-1 rounded-full bg-slate-200" /><span className="text-[10px] font-bold text-blue-600 animate-pulse">{t('common.actions.saving')}</span></>}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn("text-sm font-black", tx.type === 'out' ? "text-rose-600" : "text-emerald-600")}>{tx.type === 'out' ? '-' : '+'} {tx.amount.toLocaleString()} F</p>
                  <p className="text-[8px] font-bold uppercase tracking-widest text-slate-300 group-hover:text-slate-400">{tx.source === 'cash' ? (tx.status === 'pending' ? t('finance.journal.validate_hint') : t('finance.journal.manual_op')) : t('finance.journal.receipt_hint')}</p>
                </div>
              </div>
            ))}
            {allPayments.length === 0 ? <p className="py-6 text-sm text-slate-500">{t('finance.journal.no_movements')}</p> : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderRevenus = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-lg font-black uppercase tracking-tight">{t('finance.revenue.evolution_title')}</CardTitle><CardDescription>{t('finance.revenue.evolution_subtitle')}</CardDescription></CardHeader>
          <CardContent><div className="h-[300px] min-h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthlyData}><defs><linearGradient id="finance-income" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.12} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" vertical={false} /><XAxis axisLine={false} dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} /><YAxis axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} /><Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} /><Area dataKey="income" fill="url(#finance-income)" fillOpacity={1} stroke="#10b981" strokeWidth={3} type="monotone" /></AreaChart></ResponsiveContainer></div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-xs font-black uppercase tracking-widest text-slate-400">{t('finance.revenue.total_collected')}</CardTitle></CardHeader>
          <CardContent><h3 className="text-3xl font-black text-slate-900">{totals.totalCollected.toLocaleString()} F</h3><div className="mt-4 space-y-2"><p className="text-xs text-slate-500">{t('finance.revenue.paid_files_count', { count: totals.paidCount })}</p><p className="text-xs text-slate-500">{t('finance.revenue.pending_files_count', { count: totals.pendingCount })}</p></div></CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-lg font-black uppercase tracking-tight">{t('finance.revenue.billing_title')}</CardTitle><CardDescription>{t('finance.revenue.billing_subtitle')}</CardDescription></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 text-left">
                  <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.student')}</th>
                  <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.formation')}</th>
                  <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.status')}</th>
                  <th className="pb-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.invoices')}</th>
                  <th className="pb-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.collections')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {enrollments.map((enrollment) => {
                  const regPaid = Math.min(enrollment.amountPaid, enrollment.registrationFee);
                  const regRem = Math.max(enrollment.registrationFee - regPaid, 0);
                  const tuitionRemaining = Math.max(enrollment.balanceDue, 0);
                  return (
                    <tr key={enrollment.id} className="transition-colors hover:bg-slate-50/50">
                      <td className="py-4"><p className="text-sm font-bold text-slate-900">{enrollment.studentName || t('common.roles.student')}</p><p className="text-[10px] text-slate-400">{enrollment.studentCode || enrollment.studentId}</p></td>
                      <td className="py-4"><p className="text-xs font-medium text-slate-600">{enrollment.trainingTitle || t('common.labels.formation')}</p><p className="text-[10px] text-slate-400">{enrollment.finalAmount.toLocaleString()} F</p></td>
                      <td className="py-4"><span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-tighter', enrollment.paymentStatus === 'paid' ? 'border-emerald-100 bg-emerald-50 text-emerald-600' : 'border-amber-100 bg-amber-50 text-amber-600')}>{enrollment.paymentStatus === 'paid' ? t('finance.status.paid') : t('finance.status.pending')}</span></td>
                      <td className="py-4 text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" className="h-8 gap-2 border-slate-200 text-[10px]" onClick={() => setInvoiceTarget({ enrollment, type: 'registration' })}><Receipt size={14} /> {t('common.labels.registration')}</Button><Button size="sm" variant="outline" className="h-8 gap-2 border-slate-200 text-[10px]" onClick={() => setInvoiceTarget({ enrollment, type: 'tuition' })}><FileText size={14} /> {t('common.labels.formation')}</Button></div></td>
                      <td className="py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            className={cn('h-8 gap-2 text-[10px]', regRem <= 0 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#1e40af] hover:bg-blue-900')}
                            disabled={regRem <= 0 || submittingId === enrollment.id}
                            onClick={() => setPaymentModal({ type: 'registration', enrollment, amount: regRem })}
                          >
                            <CreditCard size={14} /> {regRem <= 0 ? t('finance.revenue.registration_paid') : t('finance.revenue.pay_registration', { amount: regRem.toLocaleString() })}
                          </Button>
                          <input
                            type="number"
                            min={1}
                            max={tuitionRemaining}
                            placeholder={t('finance.revenue.advance_placeholder')}
                            value={tuitionPayments[enrollment.id] || ''}
                            onChange={(e) => setTuitionPayments((p) => ({ ...p, [enrollment.id]: e.target.value }))}
                            className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold outline-none focus:ring-2 focus:ring-[#1e40af]"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-2 border-slate-200 text-[10px]"
                            disabled={submittingId === enrollment.id}
                            onClick={() => {
                              const proposed = parseInt(tuitionPayments[enrollment.id] || '', 10);
                              if (Number.isNaN(proposed) || proposed <= 0) {
                                setActionError('Le montant de l avance doit etre superieur a 0.');
                                return;
                              }
                              if (proposed > tuitionRemaining) {
                                setActionError('Le montant de l avance ne peut pas etre superieur au montant restant du.');
                                return;
                              }
                              setPaymentModal({ type: 'advance', enrollment, amount: proposed });
                            }}
                          >
                            <TrendingUp size={14} /> {t('finance.revenue.record_advance')}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {enrollments.length === 0 ? <tr><td colSpan={5} className="py-10 text-center text-sm text-slate-500">{t('finance.revenue.no_enrollments')}</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderDettes = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="border-red-100 bg-red-50/30">
          <CardContent className="pt-6">
            <div className="mb-4 flex items-start justify-between"><div className="rounded-lg bg-red-100 p-2 text-red-600"><AlertCircle size={24} /></div></div>
            <p className="text-xs font-black uppercase tracking-widest text-slate-500">{t('finance.debts.total_unpaid')}</p>
            <h3 className="mt-1 text-3xl font-black text-red-600">{totals.totalBalanceDue.toLocaleString()} F</h3>
            <p className="mt-2 text-[10px] text-slate-400">{t('finance.debts.total_unpaid_desc')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="mb-4 flex items-start justify-between"><div className="rounded-lg bg-amber-50 p-2 text-amber-600"><History size={24} /></div></div>
            <p className="text-xs font-black uppercase tracking-widest text-slate-500">{t('finance.debts.late_students')}</p>
            <h3 className="mt-1 text-3xl font-black text-slate-900">{totals.pendingCount}</h3>
            <p className="mt-2 text-[10px] text-slate-400">{t('finance.debts.late_students_desc')}</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-lg font-black uppercase tracking-tight">{t('finance.debts.list_title')}</CardTitle><CardDescription>{t('finance.debts.list_subtitle')}</CardDescription></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-slate-100 text-left"><th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.student')}</th><th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.pack')}</th><th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.amount_due')}</th><th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.session')}</th></tr></thead>
              <tbody className="divide-y divide-slate-50">
                {enrollments.filter((e) => e.balanceDue > 0).map((e) => (
                  <tr key={e.id}><td className="py-4"><p className="text-sm font-bold text-slate-900">{e.studentName || t('common.roles.student')}</p><p className="text-[10px] text-slate-400">{e.studentCode || e.studentId}</p></td><td className="py-4 text-xs font-medium text-slate-600">{e.trainingTitle || t('common.labels.formation')}</td><td className="py-4 text-sm font-black text-red-600">{e.balanceDue.toLocaleString()} F</td><td className="py-4 text-xs text-slate-500">{e.sessionName || '-'}</td></tr>
                ))}
                {enrollments.filter((e) => e.balanceDue > 0).length === 0 ? <tr><td colSpan={4} className="py-10 text-center text-sm text-slate-500">{t('finance.debts.no_debts')}</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderBenefice = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-lg font-black uppercase tracking-tight">{t('finance.profit.net_profit_title')}</CardTitle><CardDescription>{t('finance.profit.net_profit_subtitle')}</CardDescription></CardHeader>
          <CardContent><div className="h-[350px] min-h-[350px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthlyData}><CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" vertical={false} /><XAxis axisLine={false} dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} /><YAxis axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} /><Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} /><Bar dataKey="income" fill="#10b981" name={t('finance.profit.income')} radius={[4, 4, 0, 0]} /><Bar dataKey="expenses" fill="#f43f5e" name={t('finance.profit.expenses')} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></CardContent>
        </Card>
        <Card className="border-none bg-indigo-900 text-white"><CardContent className="pt-6"><p className="text-xs font-black uppercase tracking-widest text-indigo-300">{t('finance.profit.estimated_profit')}</p><h3 className="mt-2 text-3xl font-black">{(totals.totalCollected - totals.totalBalanceDue).toLocaleString()} F</h3><p className="mt-3 text-[10px] text-indigo-200">{t('finance.profit.estimated_profit_desc')}</p></CardContent></Card>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div><h2 className="text-3xl font-black tracking-tight text-slate-900">{t('finance.title')}</h2><p className="text-sm font-medium text-slate-500">{t('finance.subtitle')}</p></div>
        <div className="flex gap-2"><Button variant="outline" className="h-10 gap-2 rounded-xl border-slate-200 text-xs font-bold"><Download size={16} /> {t('common.actions.export')}</Button></div>
      </div>
      {error || actionError ? <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error || actionError}</div> : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {financeCards.map((card) => (
          <Card key={card.id}><CardContent className="pt-6"><div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{card.title}</p><h3 className="mt-1 text-2xl font-black text-slate-900">{loading ? '...' : `${Math.round(card.value).toLocaleString()} F`}</h3><p className="mt-1 text-[10px] text-slate-400">{card.trend}</p></div><div className={`${card.bg} rounded-xl p-3`}><card.icon className={card.color} size={22} /></div></div></CardContent></Card>
        ))}
      </div>
      <div className="flex w-fit rounded-2xl bg-slate-100 p-1">
        {financeCards.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as TabType)} className={cn('flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-all', activeTab === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600')}>
            <tab.icon size={16} className={activeTab === tab.id ? tab.color : ''} /> {tab.title}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait"><motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>{activeTab === 'caisse' && renderCaisse()}{activeTab === 'revenus' && renderRevenus()}{activeTab === 'dettes' && renderDettes()}{activeTab === 'benefice' && renderBenefice()}</motion.div></AnimatePresence>
      {invoiceTarget && <InvoiceQuickModal enrollment={invoiceTarget.enrollment} type={invoiceTarget.type} onClose={() => setInvoiceTarget(null)} t={t} formatDate={formatDate} />}
      {selectedTxData && <CashTransactionInvoiceA4 data={selectedTxData} onClose={() => setSelectedTxData(null)} />}
      {paymentModal && (
        <PaymentConfirmationModal
          data={paymentModal}
          onClose={() => setPaymentModal(null)}
          onConfirm={async (amount) => {
            setPaymentModal(null);
            if (paymentModal.type === 'registration') {
              await handleRegistrationPayment(paymentModal.enrollment, amount);
            } else {
              await handleTuitionAdvance(paymentModal.enrollment, amount);
            }
          }}
        />
      )}
      {successPopup && <CelebrationPopup popup={successPopup} onClose={() => setSuccessPopup(null)} />}
      {showCashModal && <CashTransactionModal type={showCashModal} currentBalance={data?.cashBalance.balance || 0} onClose={() => setShowCashModal(null)} onSubmit={handleCreateCashTx} />}
      {selectedCashTx && <CashValidationModal transaction={selectedCashTx} currentBalance={data?.cashBalance.balance || 0} onClose={() => setSelectedCashTx(null)} onApprove={handleApproveCashTx} onReject={handleRejectCashTx} />}
    </div>
  );
};

const PaymentConfirmationModal: React.FC<{
  data: PaymentModalState;
  onClose: () => void;
  onConfirm: (amount: number) => Promise<void>;
}> = ({ data, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(String(data.amount));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPaid = data.enrollment.amountPaid;
  const totalDue = data.enrollment.finalAmount;
  const remaining = Math.max(data.enrollment.balanceDue, 0);
  const registrationRemaining = Math.max(data.enrollment.registrationFee - Math.min(data.enrollment.amountPaid, data.enrollment.registrationFee), 0);

  const validateAndSubmit = async () => {
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Le montant doit etre superieur a 0.');
      return;
    }
    if (data.type === 'registration' && numeric > registrationRemaining) {
      setError('Le montant d inscription ne peut pas depasser le montant restant a regler.');
      return;
    }
    if (data.type === 'advance' && numeric > remaining) {
      setError('Le montant de l avance ne peut pas etre superieur au montant restant du.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(numeric);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Validation impossible.');
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
  };

  const afterCurrent = Math.max(remaining - Number(amount || 0), 0);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0" onClick={onClose} />
      <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative w-full max-w-2xl overflow-hidden rounded-[28px] bg-white shadow-2xl">
        <div className="border-b border-slate-100 bg-slate-50 px-6 py-5">
          <h3 className="text-xl font-black text-slate-900">
            {data.type === 'registration' ? t('finance.revenue.invoice_reg') : t('finance.revenue.record_advance')}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{t('finance.revenue.invoice_preview')}</p>
        </div>
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('common.roles.student')}</p>
              <p className="mt-2 text-lg font-black text-slate-900">{data.enrollment.studentName || t('common.roles.student')}</p>
              <p className="mt-1 text-xs text-slate-500">{data.enrollment.studentCode || data.enrollment.studentId}</p>
              <p className="mt-1 text-xs text-slate-500">{data.enrollment.studentEmail || '-'}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('common.labels.formation')}</p>
              <p className="mt-2 text-sm font-black text-slate-900">{data.enrollment.trainingTitle || t('common.labels.formation')}</p>
              <p className="mt-1 text-xs text-slate-500">{data.enrollment.sessionName || '-'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.already_paid')}</p>
              <p className="mt-2 text-xl font-black text-slate-900">{formatFCFA(totalPaid)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.total_amount')}</p>
              <p className="mt-2 text-xl font-black text-slate-900">{formatFCFA(totalDue)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.remaining')}</p>
              <p className="mt-2 text-xl font-black text-emerald-700">{formatFCFA(afterCurrent)}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <label className="text-[10px] font-black uppercase tracking-widest text-blue-700">
              {data.type === 'registration' ? 'Montant inscription a valider' : 'Montant de l avance'}
            </label>
            <input
              type="number"
              min={1}
              max={data.type === 'registration' ? registrationRemaining : remaining}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-3 w-full rounded-2xl border border-blue-200 bg-white px-4 py-3 text-lg font-black text-slate-900 outline-none focus:ring-2 focus:ring-[#1e40af]"
            />
          </div>

          {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button variant="outline" onClick={onClose} disabled={submitting}>{t('internships.modals.cancel')}</Button>
          <Button className="bg-[#1e40af] hover:bg-blue-900" onClick={() => void validateAndSubmit()} disabled={submitting}>
            {submitting ? t('common.actions.saving') : t('finance.status.paid')}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const CelebrationPopup: React.FC<{ popup: SuccessPopupState; onClose: () => void }> = ({ popup, onClose }) => {
  const fireworks = Array.from({ length: 16 }, (_, index) => ({
    id: index,
    left: `${8 + ((index * 6.1) % 84)}%`,
    top: `${10 + ((index * 9.3) % 70)}%`,
    delay: index * 0.05,
    color: ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'][index % 4],
  }));

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0" onClick={onClose} />
      <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative w-full max-w-lg overflow-hidden rounded-[30px] bg-white px-8 py-10 text-center shadow-2xl">
        {popup.celebrate ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {fireworks.map((firework) => (
              <motion.span
                key={firework.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 1.8, 0.6], opacity: [0, 1, 0] }}
                transition={{ duration: 1.6, delay: firework.delay, repeat: Infinity, repeatDelay: 0.6 }}
                className="absolute h-6 w-6 rounded-full blur-[2px]"
                style={{ left: firework.left, top: firework.top, backgroundColor: firework.color }}
              />
            ))}
          </div>
        ) : null}
        <div className="relative">
          <div className="mx-auto flex h-18 w-18 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle size={34} />
          </div>
          <h3 className="mt-5 text-2xl font-black text-slate-900">{popup.title}</h3>
          <p className="mt-3 text-sm text-slate-600">{popup.message}</p>
          {typeof popup.amount === 'number' ? (
            <motion.p
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="mt-6 text-4xl font-black text-emerald-600"
            >
              {formatFCFA(popup.amount)}
            </motion.p>
          ) : null}
          <Button className="mt-8 bg-[#1e40af] px-8 hover:bg-blue-900" onClick={onClose}>
            OK
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const InvoiceQuickModal: React.FC<{
  enrollment: EnrollmentRecord;
  type: InvoiceType;
  onClose: () => void;
  t: any;
  formatDate: (d?: string) => string;
}> = ({ enrollment, type, onClose, t, formatDate }) => {
  const totalDue = type === 'registration' ? enrollment.registrationFee : enrollment.tuitionFee;
  const alreadyPaid = type === 'registration' ? Math.min(enrollment.amountPaid, enrollment.registrationFee) : Math.max(enrollment.amountPaid - enrollment.registrationFee, 0);
  const remaining = Math.max(totalDue - alreadyPaid, 0);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-slate-100 p-5"><h3 className="text-xl font-black text-slate-900">{type === 'registration' ? t('finance.revenue.invoice_reg') : t('finance.revenue.invoice_tuition')}</h3><p className="text-sm text-slate-500">{t('finance.revenue.invoice_preview')}</p></div>
        <div className="space-y-4 p-5"><div className="grid grid-cols-1 gap-4 md:grid-cols-2"><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.student')}</p><p className="text-sm font-bold text-slate-900">{enrollment.studentName || t('common.roles.student')}</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.table.formation')}</p><p className="text-sm font-bold text-slate-900">{enrollment.trainingTitle || t('common.labels.formation')}</p></div></div><div className="space-y-2 rounded-xl border border-slate-200 p-4"><p className="flex justify-between text-sm"><span className="text-slate-500">{t('finance.table.total_amount')}</span><span className="font-bold text-slate-900">{Math.round(totalDue).toLocaleString()} F</span></p><p className="flex justify-between text-sm"><span className="text-slate-500">{t('finance.table.already_paid')}</span><span className="font-bold text-emerald-600">{Math.round(alreadyPaid).toLocaleString()} F</span></p><p className="flex justify-between border-t border-slate-200 pt-2 text-sm"><span className="text-slate-500">{t('finance.table.remaining')}</span><span className="font-black text-[#1e40af]">{Math.round(remaining).toLocaleString()} F</span></p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">{t('finance.table.session')}: {enrollment.sessionName || '-'} | {t('common.labels.date')} {t('common.labels.registration')}: {formatDate(enrollment.enrollmentDate)}</div></div>
        <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4"><Button variant="outline" onClick={onClose}>{t('common.actions.close')}</Button><Button className="bg-[#1e40af] hover:bg-blue-900" onClick={() => window.print()}>{t('common.actions.print')}</Button></div>
      </motion.div>
    </div>
  );
};
