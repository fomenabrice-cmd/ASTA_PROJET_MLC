import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, CreditCard, GraduationCap, IdCard, KeyRound, Mail, MessageCircle, Phone, Printer, Send, Smartphone, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { StudentIdentityCardModal, type StudentIdentityCardData } from '@/src/components/students/StudentIdentityCardModal';
import { User } from '@/src/types/asta';
import { cn } from '@/src/lib/utils';

interface StudentProfileViewProps {
  user: User;
  onBack: () => void;
  onActivateAccount?: () => void;
  onEditProfile?: () => void;
  accountActionLoading?: boolean;
  accountMessage?: string | null;
}

function normalizePhone(phone?: string) {
  if (!phone) {
    return '';
  }
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) {
    return digits;
  }
  if (digits.startsWith('237')) {
    return `+${digits}`;
  }
  if (digits.length === 9) {
    return `+237${digits}`;
  }
  return digits;
}

function buildWelcomeMessage(user: User, t: any) {
  const email = user.accountEmail || user.email || '-';
  const password = user.generatedPassword || t('users.profile.credentials.temp_password_not_generated');
  return t('users.profile.welcome_message', { name: user.name, email, password });
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  user,
  onBack,
  onActivateAccount,
  onEditProfile,
  accountActionLoading = false,
  accountMessage = null,
}) => {
  const { t, i18n } = useTranslation();
  const [isCardOpen, setIsCardOpen] = useState(false);
  const progress = user.progress ?? 0;
  const tuitionDue = user.tuitionDue ?? 0;
  const tuitionPaid = user.tuitionPaid ?? 0;
  const remaining = Math.max(0, tuitionDue - tuitionPaid);
  const phone = normalizePhone(user.phone);
  const canSendCredentials = Boolean(phone && user.accountEmail && user.generatedPassword);
  
  const welcomeMessage = buildWelcomeMessage(user, t);
  const whatsappLink = canSendCredentials
    ? `https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(welcomeMessage)}`
    : '#';
  const telegramLink = canSendCredentials
    ? `https://t.me/share/url?url=ASTA_TRAINING&text=${encodeURIComponent(welcomeMessage)}`
    : '#';
  const smsLink = canSendCredentials
    ? `sms:${phone}?body=${encodeURIComponent(welcomeMessage)}`
    : '#';

  const handlePrint = () => {
    window.print();
  };

  const cardData = useMemo<StudentIdentityCardData>(
    () => ({
      studentName: user.name,
      studentCode: user.studentCode || 'EN COURS',
      trainingTitle: user.formation || t('users.profile.no_formation'),
      sessionName: user.sessionName,
      sessionStartDate: user.sessionStartDate || user.joinDate,
      sessionEndDate: user.sessionEndDate,
      avatarUrl: user.avatarUrl || null,
      balanceDue: remaining,
      paymentStatus: user.paymentStatus,
      preferredSchedule: user.preferredSchedule,
      centerLabel: 'ASTA Training Academy',
    }),
    [remaining, t, user]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 font-medium text-slate-500 transition-colors hover:text-blue-600">
          <ArrowLeft size={20} />
          <span>{t('users.profile.back')}</span>
        </button>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setIsCardOpen(true)} className="border-slate-200 text-slate-700 hover:bg-slate-50">
            <IdCard size={16} className="mr-2" />
            {t('common.actions.student_card') || 'Carte élève'}
          </Button>
          {onEditProfile ? (
            <Button variant="outline" onClick={onEditProfile} className="border-slate-200 text-slate-700 hover:bg-slate-50">
              {t('users.profile.edit')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col gap-8 md:flex-row md:items-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] bg-blue-100 text-4xl font-black text-blue-700">
            {user.name.charAt(0)}
          </div>
          <div className="flex-1 space-y-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-black tracking-tight text-slate-900">{user.name}</h1>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  {user.status === 'active' ? t('users.filters.active') : t('users.filters.inactive')}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-2 font-semibold text-blue-600">
                <GraduationCap size={18} />
                {user.formation || t('users.profile.no_formation')}
              </p>
            </div>
            <div className="flex flex-wrap gap-6 text-sm text-slate-500">
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-slate-400" />
                {user.email}
              </div>
              <div className="flex items-center gap-2">
                <Phone size={16} className="text-slate-400" />
                {user.phone || t('users.profile.no_phone')}
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-slate-400" />
                {t('users.profile.joined_on', { date: new Date(user.joinDate).toLocaleDateString(i18n.language) })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-8">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-slate-900">{t('users.profile.pedagogy_progress')}</h2>
              <span className="rounded-xl bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">{progress}%</span>
            </div>
            <div className="mt-6 h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">{t('users.profile.objectives')}</h3>
                <div className="mt-4 space-y-3">
                  {(user.objectives || []).length > 0 ? (
                    user.objectives?.map((objective) => (
                      <div key={objective.id} className="flex items-center gap-3">
                        <CheckCircle2 size={16} className={objective.completed ? 'text-emerald-500' : 'text-slate-300'} />
                        <span className={cn('text-sm', objective.completed ? 'font-medium text-slate-700' : 'text-slate-400')}>
                          {objective.title}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">{t('users.profile.no_objectives')}</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">{t('users.profile.grades')}</h3>
                <div className="mt-4 space-y-3">
                  {(user.grades || []).length > 0 ? (
                    user.grades?.map((grade) => (
                      <div key={grade.id} className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{grade.subject}</p>
                          <p className="text-[10px] uppercase tracking-widest text-slate-400">{new Date(grade.date).toLocaleDateString(i18n.language)}</p>
                        </div>
                        <span className="text-lg font-black text-blue-700">{grade.score}/20</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">{t('users.profile.no_grades')}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-8 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-black text-slate-900">
              <KeyRound size={18} className="text-blue-600" />
              {t('users.profile.credentials.title')}
            </h2>
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-blue-100 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('users.profile.credentials.email_label')}</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{user.accountEmail || user.email || t('users.profile.no_email')}</p>
              </div>
              <div className="rounded-2xl border border-blue-100 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('users.profile.credentials.temp_password_label')}</p>
                <p className="mt-1 text-sm font-black text-blue-700">{user.generatedPassword || t('users.profile.credentials.no_password_yet')}</p>
                {user.credentialsGeneratedAt ? (
                  <p className="mt-1 text-[10px] uppercase tracking-widest text-slate-400">
                    {t('users.profile.credentials.generated_on', { date: new Date(user.credentialsGeneratedAt).toLocaleString(i18n.language) })}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={onActivateAccount}
                  disabled={accountActionLoading || !onActivateAccount || !(user.accountEmail || user.email)}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {accountActionLoading ? t('users.profile.credentials.activating') : user.hasAccount ? t('users.profile.credentials.regenerate') : t('users.profile.credentials.activate')}
                </Button>
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-bold transition-colors',
                    canSendCredentials
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                  )}
                >
                  <MessageCircle size={16} />
                  {t('users.profile.credentials.send_whatsapp')}
                </a>
                <a
                  href={smsLink}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-bold transition-colors',
                    canSendCredentials
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                  )}
                >
                  <Smartphone size={16} />
                  {t('users.profile.credentials.send_sms')}
                </a>
                <a
                  href={telegramLink}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-bold transition-colors',
                    canSendCredentials
                      ? 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
                      : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                  )}
                >
                  <Send size={16} />
                  {t('users.profile.credentials.telegram') || 'Telegram'}
                </a>
                <Button
                  variant="outline"
                  onClick={handlePrint}
                  className="flex gap-2 border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <Printer size={16} />
                  {t('users.profile.credentials.print')}
                </Button>
              </div>

              {accountMessage ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                  {accountMessage}
                </div>
              ) : null}
              {!canSendCredentials ? (
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <Send size={12} />
                  {t('users.profile.credentials.send_notice')}
                </p>
              ) : null}
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900 p-8 text-white shadow-2xl shadow-slate-900/20">
            <h2 className="flex items-center gap-2 text-lg font-black">
              <Wallet size={20} className="text-blue-400" />
              {t('users.profile.finance_status')}
            </h2>
            <div className="mt-8 space-y-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('users.profile.finance.total_amount')}</p>
                <p className="mt-1 text-2xl font-black">{tuitionDue.toLocaleString()} FCFA</p>
              </div>
              <div className="grid gap-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">{t('users.profile.finance.paid_amount')}</p>
                  <p className="mt-1 text-xl font-black text-emerald-400">{tuitionPaid.toLocaleString()} FCFA</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-red-400">{t('users.profile.finance.remaining_amount')}</p>
                  <p className="mt-1 text-xl font-black text-red-400">{remaining.toLocaleString()} FCFA</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-300">{t('users.profile.finance.payment_status')}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-bold text-white">
                    <CreditCard size={16} className="text-blue-300" />
                    {user.paymentStatus === 'paid' ? t('users.filters.paid') : user.paymentStatus === 'partial' ? t('users.filters.partial') : t('users.filters.unpaid')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">{t('users.profile.finance.registered_payments')}</h3>
            <div className="mt-4 space-y-3">
              {(user.payments || []).length > 0 ? (
                user.payments?.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{payment.amount.toLocaleString()} FCFA</p>
                      <p className="text-[10px] uppercase tracking-widest text-slate-400">{payment.method}</p>
                    </div>
                    <p className="text-xs font-medium text-slate-500">{new Date(payment.date).toLocaleDateString(i18n.language)}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">{t('users.profile.finance.no_payments')}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <StudentIdentityCardModal open={isCardOpen} data={cardData} onClose={() => setIsCardOpen(false)} />
    </div>
  );
};
