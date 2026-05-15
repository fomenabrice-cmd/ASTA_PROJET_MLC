import React, { useState } from 'react';
import { MessageSquare, Smartphone, Eye, EyeOff, Check, ShieldCheck, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/src/lib/utils';

interface CredentialsSenderProps {
  user: {
    name: string;
    email: string;
    phone: string;
    password?: string;
  };
  className?: string;
}

export const CredentialsSender: React.FC<CredentialsSenderProps> = ({ user, className }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const hasProvisionedPassword = Boolean(user.password && user.password.trim());
  const displayPassword = user.password || '';

  const formatPhone = (phone: string) => {
    const cleaned = phone.replace(/\s+/g, '');
    if (!cleaned.startsWith('+') && !cleaned.startsWith('00') && cleaned.length === 9) {
      return `+237${cleaned}`;
    }
    return cleaned;
  };

  const appUrl = window.location.origin;
  const message = `Bienvenue chez ASTA Archisoft Training Center !
Voici vos identifiants de connexion :
Email : ${user.email}
Mot de passe : ${displayPassword}

Lien : ${appUrl}

Veuillez changer votre mot de passe apres votre premiere connexion.`;

  const showToast = () => {
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 3000);
  };

  const handleWhatsApp = () => {
    if (!hasProvisionedPassword) {
      return;
    }

    const phone = formatPhone(user.phone);
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/${phone.replace('+', '')}?text=${encodedMessage}`, '_blank');
    setLastSent(new Date().toLocaleString('fr-FR'));
    showToast();
  };

  const handleSMS = () => {
    if (!hasProvisionedPassword) {
      return;
    }

    const phone = formatPhone(user.phone);
    const encodedMessage = encodeURIComponent(message);
    window.open(`sms:${phone}?body=${encodedMessage}`, '_blank');
    setLastSent(new Date().toLocaleString('fr-FR'));
    showToast();
  };

  return (
    <div className={cn('bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm', className)}>
      <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck size={18} className="text-[#1e40af]" /> Acces Compte
        </h3>
        {lastSent && (
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            <Clock size={12} /> Dernier envoi: {lastSent}
          </div>
        )}
      </div>

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Identifiant (Email)</p>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm font-bold text-slate-700 truncate">
              {user.email}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mot de passe</p>
            <div className="relative">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm font-bold text-slate-700 font-mono tracking-wider">
                {hasProvisionedPassword ? (showPassword ? displayPassword : '************') : 'Mot de passe non genere'}
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                disabled={!hasProvisionedPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        {!hasProvisionedPassword ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-amber-700">
            Generez d&apos;abord un vrai mot de passe avant partage.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleWhatsApp}
            disabled={!hasProvisionedPassword}
            className="flex items-center justify-center gap-2 py-3 bg-[#25D366] text-white rounded-xl font-bold text-xs transition-all hover:opacity-90 shadow-lg shadow-[#25D366]/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            <MessageSquare size={16} /> WhatsApp
          </button>
          <button
            type="button"
            onClick={handleSMS}
            disabled={!hasProvisionedPassword}
            className="flex items-center justify-center gap-2 py-3 bg-[#3b82f6] text-white rounded-xl font-bold text-xs transition-all hover:opacity-90 shadow-lg shadow-[#3b82f6]/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            <Smartphone size={16} /> SMS
          </button>
        </div>

        <AnimatePresence>
          {isCopied && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center justify-center gap-2 text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 py-2 rounded-lg border border-emerald-100"
            >
              <Check size={12} /> Lien de partage genere !
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
