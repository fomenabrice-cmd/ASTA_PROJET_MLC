import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, Lock, Search, TrendingUp, AlertCircle, CheckCircle2, Wallet, X, Calendar, Clock, FileText, CreditCard, Receipt } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '@/src/lib/utils';
import { useRegistration, RegistrationPayment } from '@/src/context/RegistrationContext';

const Progress: React.FC<{ value: number; className?: string }> = ({ value, className }) => (
  <div className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} className={cn('h-full transition-all duration-500', value >= 100 ? 'bg-emerald-500' : 'bg-[#1e40af]')} />
  </div>
);

export const PaymentValidator: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { payments } = useRegistration();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<RegistrationPayment | null>(null);

  const filteredPayments = payments.filter((payment) => payment.studentName.toLowerCase().includes(searchTerm.toLowerCase()));

  const calculateStatus = (payment: RegistrationPayment) => {
    if (!payment.packPrice || !payment.durationMonths) {
      return { isBlocked: false, debt: 0, progress: 0 };
    }

    const installmentAmount = payment.packPrice / payment.durationMonths;
    const dueAmount = installmentAmount * (payment.currentMonth || 1);
    const totalPaid = payment.totalTuitionPaid || 0;
    const debt = Math.max(0, dueAmount - totalPaid);
    const isBlocked = totalPaid < dueAmount;
    const progress = (totalPaid / payment.packPrice) * 100;

    return { isBlocked, debt, progress };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder={t('validations.validator.search_placeholder')}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none transition-all focus:ring-2 focus:ring-[#1e40af]"
          />
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
            <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            {t('validations.validator.status_ok')}
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
            <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            {t('validations.validator.status_late')}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.student_pack')}</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.session')}</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.invoices')}</th>
                <th className="px-6 py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.registration_fee')}</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.tuition')}</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('validations.validator.table.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPayments.map((payment) => {
                const { isBlocked, debt, progress } = calculateStatus(payment);
                const isRegistrationPaid = payment.status === 'paid';

                return (
                  <tr key={payment.studentId} className="group cursor-pointer transition-colors hover:bg-slate-50/50" onClick={() => setSelectedStudent(payment)}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={cn('relative flex h-10 w-10 items-center justify-center rounded-xl text-sm font-black', isBlocked ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700')}>
                          {payment.studentName
                            .split(' ')
                            .map((name) => name[0])
                            .join('')}
                          {isBlocked ? (
                            <div className="absolute -right-1 -top-1 rounded-full bg-red-500 p-0.5 text-white shadow-sm">
                              <Lock size={10} />
                            </div>
                          ) : null}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{payment.studentName}</p>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{payment.packName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-800">{payment.selectedSession || t('finance.validator.session_undefined')}</p>
                        <p className="text-[10px] font-medium text-slate-400">
                          {payment.sessionStart ? `${t('finance.validator.session_start')}: ${new Date(payment.sessionStart).toLocaleDateString(i18n.language)}` : t('finance.validator.start_date_undefined')}
                          {payment.sessionEnd ? ` - ${new Date(payment.sessionEnd).toLocaleDateString(i18n.language)}` : ''}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="inline-flex w-fit items-center gap-1 rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-blue-700">
                          <Receipt size={12} /> {t('finance.revenue.invoice_reg')}
                        </span>
                        <span className="inline-flex w-fit items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-700">
                          <FileText size={12} /> {t('finance.revenue.invoice_tuition')}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {isRegistrationPaid ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-100 bg-emerald-50 px-2 py-1 text-emerald-600">
                          <CheckCircle2 size={14} />
                          <span className="text-[10px] font-black uppercase">{t('finance.status.paid')}</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-2 py-1 text-amber-600">
                          <AlertCircle size={14} />
                          <span className="text-[10px] font-black uppercase tracking-tighter">{t('finance.status.pending')}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="max-w-[220px] space-y-2">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span className="uppercase tracking-widest text-slate-400">{t('finance.table.already_paid')}: {(payment.totalTuitionPaid || 0).toLocaleString()} F</span>
                          <span className="text-slate-900">{(payment.packPrice || 0).toLocaleString()} F</span>
                        </div>
                        <Progress value={progress} />
                        {debt > 0 ? (
                          <p className="text-[10px] font-black uppercase tracking-tighter text-red-500">{t('finance.table.missing')} {debt.toLocaleString()} F {t('finance.table.for_month')} {payment.currentMonth}</p>
                        ) : (
                          <p className="text-[10px] font-black uppercase tracking-tighter text-emerald-600">{t('finance.table.tuition_up_to_date')}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {isBlocked ? (
                        <div className="flex items-center gap-2 text-red-600">
                          <div className="rounded-lg bg-red-100 p-1.5">
                            <ShieldAlert size={16} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase leading-none">{t('finance.validator.blocked')}</p>
                            <p className="text-[9px] font-bold uppercase tracking-tighter opacity-70">{t('finance.validator.payment_default')}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-emerald-600">
                          <div className="rounded-lg bg-emerald-100 p-1.5">
                            <ShieldCheck size={16} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase leading-none">{t('finance.validator.valid')}</p>
                            <p className="text-[9px] font-bold uppercase tracking-tighter opacity-70">{t('finance.validator.account_up_to_date')}</p>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="group relative overflow-hidden rounded-2xl bg-slate-900 p-6 text-white">
          <div className="relative z-10">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20">
              <TrendingUp className="text-blue-400" size={20} />
            </div>
            <h4 className="mb-2 text-xs font-black uppercase tracking-widest">{t('finance.validator.calculation_rules')}</h4>
            <p className="text-sm leading-relaxed text-slate-400">
              {t('finance.validator.calculation_desc')}
              <span className="mt-2 block font-bold text-white">{t('finance.validator.calculation_example')}</span>
            </p>
          </div>
          <Wallet className="absolute -bottom-4 -right-4 text-white/5 transition-transform duration-500 group-hover:scale-110" size={120} />
        </div>

        <div className="group relative overflow-hidden rounded-2xl bg-red-600 p-6 text-white">
          <div className="relative z-10">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
              <Lock className="text-white" size={20} />
            </div>
            <h4 className="mb-2 text-xs font-black uppercase tracking-widest">{t('finance.validator.blocking_rules')}</h4>
            <p className="text-sm leading-relaxed text-red-100">
              {t('finance.validator.blocking_desc')}
            </p>
          </div>
          <ShieldAlert className="absolute -bottom-4 -right-4 text-white/5 transition-transform duration-500 group-hover:scale-110" size={120} />
        </div>

        <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <CreditCard size={24} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.validator.payment_flow')}</p>
              <p className="text-sm font-bold text-slate-900">{t('finance.validator.payment_flow_desc')}</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            {t('finance.validator.sync_notice')}
          </p>
        </div>
      </div>

      <AnimatePresence>
        {selectedStudent ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedStudent(null)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1e40af] text-lg font-black text-white">
                    {selectedStudent.studentName
                      .split(' ')
                      .map((name) => name[0])
                      .join('')}
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight text-slate-900">{selectedStudent.studentName}</h3>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{selectedStudent.packName}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedStudent(null)} className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-200">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 space-y-8 overflow-y-auto p-6 md:p-8">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-blue-400">{t('finance.validator.validation_date')}</p>
                      <div className="flex items-center gap-2 font-bold text-blue-900">
                        <ShieldCheck size={16} />
                        {selectedStudent.validationDate ? new Date(selectedStudent.validationDate).toLocaleDateString(i18n.language, { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('finance.validator.status_pending')}
                      </div>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.validator.session_start')}</p>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Calendar size={16} className="text-[#1e40af]" />
                      {selectedStudent.sessionStart ? new Date(selectedStudent.sessionStart).toLocaleDateString(i18n.language, { day: '2-digit', month: 'long', year: 'numeric' }) : '-'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.validator.session_end')}</p>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Clock size={16} className="text-[#1e40af]" />
                      {selectedStudent.sessionEnd ? new Date(selectedStudent.sessionEnd).toLocaleDateString(i18n.language, { day: '2-digit', month: 'long', year: 'numeric' }) : '-'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-900">
                      <TrendingUp size={16} className="text-[#1e40af]" />
                      {t('finance.validator.payment_history')}
                    </h4>
                    <div className="space-y-3">
                      {selectedStudent.paymentHistory.length > 0 ? (
                        selectedStudent.paymentHistory.map((payment) => (
                          <div key={payment.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-white p-3 shadow-sm transition-all hover:border-blue-200">
                            <div className="flex items-center gap-3">
                              <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg', payment.type === 'registration' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600')}>
                                {payment.type === 'registration' ? <Receipt size={14} /> : <CreditCard size={14} />}
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-900">{payment.type === 'registration' ? t('finance.validator.registration_fees') : t('finance.validator.tuition_advance')}</p>
                                <p className="text-[10px] font-medium text-slate-400">{new Date(payment.date).toLocaleString('fr-FR')}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-black text-slate-900">{payment.amount.toLocaleString()} F</p>
                              <p className="text-[9px] font-bold uppercase text-slate-400">{payment.method}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center">
                          <AlertCircle className="mx-auto mb-2 text-slate-300" size={24} />
                          <p className="text-xs font-medium text-slate-400">{t('finance.validator.no_payment_found')}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-900">
                      <Calendar size={16} className="text-[#1e40af]" />
                      Echeances de paiement
                    </h4>
                    <div className="space-y-3">
                      {selectedStudent.deadlines.map((deadline, index) => (
                        <div key={deadline.id} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4">
                          <div className="flex items-center gap-3">
                            <div className={cn('flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black', deadline.status === 'paid' ? 'bg-emerald-500 text-white' : deadline.status === 'partial' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500')}>
                              {index + 1}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900">{t('finance.validator.deadline_n', { n: index + 1 })}</p>
                              <p className="text-[10px] font-medium text-slate-400">{t('finance.validator.pay_before')} {new Date(deadline.dueDate).toLocaleDateString(i18n.language)}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-black text-slate-900">{deadline.amount.toLocaleString()} F</p>
                            <span className={cn('rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-tighter', deadline.status === 'paid' ? 'border-emerald-100 bg-emerald-50 text-emerald-600' : deadline.status === 'partial' ? 'border-amber-100 bg-amber-50 text-amber-600' : 'border-slate-200 bg-slate-100 text-slate-400')}>
                              {deadline.status === 'paid' ? t('finance.validator.status_paid') : deadline.status === 'partial' ? t('finance.validator.status_partial') : t('finance.validator.status_pending')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 p-6">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.validator.sync_notice')}</p>
                </div>
                <button onClick={() => setSelectedStudent(null)} className="rounded-xl bg-slate-900 px-6 py-2 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-slate-800">
                  {t('common.close')}
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
