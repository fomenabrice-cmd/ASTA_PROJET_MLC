import React from 'react';
import { ArrowLeft, Briefcase, Calendar, KeyRound, Mail, MessageCircle, Phone, Printer, Send, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { User } from '@/src/types/asta';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';

interface PersonnelProfileViewProps {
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
  const isSuperadmin = user.email === 'fomenabrice@gmail.com';
  const roleLabel = isSuperadmin ? t('users.roles.superadmin') : user.role === 'admin' ? t('users.roles.admin') : user.role === 'secretary' ? t('users.roles.secretary') : t('users.roles.personnel');
  return t('users.profile.staff_welcome_message', { name: user.name, role: roleLabel, email, password });
}

export const PersonnelProfileView: React.FC<PersonnelProfileViewProps> = ({
  user,
  onBack,
  onActivateAccount,
  onEditProfile,
  accountActionLoading = false,
  accountMessage = null,
}) => {
  const { t, i18n } = useTranslation();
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

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 font-medium text-slate-500 transition-colors hover:text-blue-600">
          <ArrowLeft size={20} />
          <span>{t('users.profile.back')}</span>
        </button>
        {onEditProfile ? (
          <Button variant="outline" onClick={onEditProfile} className="border-slate-200 text-slate-700 hover:bg-slate-50">
            {t('users.profile.edit')}
          </Button>
        ) : null}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col gap-8 md:flex-row md:items-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] bg-slate-100 text-4xl font-black text-slate-700">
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
                <Briefcase size={18} />
                {user.email === 'fomenabrice@gmail.com' ? t('users.roles.superadmin') : user.role === 'admin' ? t('users.roles.admin') : user.role === 'secretary' ? t('users.roles.secretary') : user.role === 'intern' ? t('users.roles.intern') : t('users.roles.personnel')}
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

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8">
          <div className="rounded-3xl bg-slate-900 p-8 text-white shadow-2xl shadow-slate-900/20">
            <h2 className="flex items-center gap-2 text-lg font-black">
              <ShieldCheck size={20} className="text-blue-400" />
              {t('users.profile.hr_file')}
            </h2>
            <div className="mt-8 space-y-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('users.table.role')}</p>
                <p className="mt-1 text-xl font-black">{user.role}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('users.filters.status_account')}</p>
                <p className="mt-1 text-xl font-black">{user.status === 'active' ? t('users.filters.active') : t('users.filters.inactive')}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('users.profile.entry_date')}</p>
                <p className="mt-1 text-xl font-black">{new Date(user.joinDate).toLocaleDateString(i18n.language)}</p>
              </div>
            </div>
          </div>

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

              <div className="flex flex-col gap-3">
                {onActivateAccount ? (
                  <Button
                    onClick={onActivateAccount}
                    disabled={accountActionLoading || !(user.accountEmail || user.email)}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {accountActionLoading ? t('users.profile.credentials.activating') : user.hasAccount ? t('users.profile.credentials.regenerate') : t('users.profile.credentials.activate')}
                  </Button>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
                    {t('users.profile.credentials.admin_only')}
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-bold transition-colors',
                      canSendCredentials
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                    )}
                  >
                    <MessageCircle size={14} />
                    {t('users.profile.credentials.send_whatsapp_short') || 'WhatsApp'}
                  </a>
                  <a
                    href={smsLink}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-bold transition-colors',
                      canSendCredentials
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                        : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                    )}
                  >
                    <Smartphone size={14} />
                    {t('users.profile.credentials.send_sms_short') || 'SMS'}
                  </a>
                  <a
                    href={telegramLink}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-bold transition-colors',
                      canSendCredentials
                        ? 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
                        : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
                    )}
                  >
                    <Send size={14} />
                    {t('users.profile.credentials.telegram') || 'Telegram'}
                  </a>
                  <Button
                    variant="outline"
                    onClick={handlePrint}
                    className="flex gap-2 border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer size={14} />
                    {t('users.profile.credentials.print')}
                  </Button>
                </div>
              </div>

              {accountMessage ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                  {accountMessage}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-black text-slate-900">
            <Users size={20} className="text-blue-600" />
            {t('users.profile.real_view')}
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <InfoBlock label={t('users.modals.create.full_name')} value={user.name} />
            <InfoBlock label={t('users.modals.create.email')} value={user.email} />
            <InfoBlock label={t('users.modals.create.phone')} value={user.phone || t('users.profile.no_phone')} />
            <InfoBlock label={t('users.table.role')} value={user.email === 'fomenabrice@gmail.com' ? t('users.roles.superadmin') : user.role} />
            <InfoBlock label={t('users.profile.associated_formation')} value={user.formation || t('users.profile.none')} />
            <InfoBlock label={t('users.table.join_date')} value={new Date(user.joinDate).toLocaleDateString(i18n.language)} />
          </div>
        </div>
      </div>
    </div>
  );
};

const InfoBlock: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl bg-slate-50 p-4">
    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-2 text-sm font-medium text-slate-700">{value}</p>
  </div>
);
