import React, { useState } from 'react';
import { 
  Wallet, 
  UserCheck, 
  AlertCircle, 
  CheckCircle2, 
  Printer, 
  Download, 
  FileText, 
  Search, 
  Filter, 
  ArrowRight,
  ShieldAlert,
  CreditCard,
  Building2,
  Clock,
  TrendingUp,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '@/src/lib/utils';
import { useRegistration, RegistrationPayment } from '@/src/context/RegistrationContext';
import { PaymentValidator } from '@/src/components/Finance/PaymentValidator';

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cn("bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden", className)}>
    {children}
  </div>
);

const Badge: React.FC<{ children: React.ReactNode; variant?: 'success' | 'warning' | 'error' | 'neutral' }> = ({ children, variant = 'neutral' }) => {
  const variants = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-100',
    error: 'bg-red-50 text-red-700 border-red-100',
    neutral: 'bg-slate-50 text-slate-700 border-slate-100',
  };
  return (
    <span className={cn("px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border", variants[variant])}>
      {children}
    </span>
  );
};

export const RegistrationValidation: React.FC = () => {
  const { t } = useTranslation();
  const { getRegistrationStats } = useRegistration();
  const stats = getRegistrationStats();

  return (
    <div className="space-y-8">
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <ShieldAlert className="text-[#1e40af]" size={32} />
            {t('validations.title')}
          </h1>
          <p className="text-slate-500 font-medium mt-1">{t('validations.subtitle')}</p>
        </div>
        <div className="flex gap-4">
          <Card className="px-6 py-4 bg-emerald-50 border-emerald-100">
            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">{t('validations.total_collected_reg')}</p>
            <p className="text-2xl font-black text-emerald-900">{stats.totalCollected.toLocaleString()} FCFA</p>
          </Card>
          <Card className="px-6 py-4 bg-[#1e40af]/5 border-blue-100">
            <p className="text-[10px] font-black text-[#1e40af] uppercase tracking-widest mb-1">{t('validations.total_tuition_collected')}</p>
            <p className="text-2xl font-black text-blue-900">{stats.totalTuitionCollected.toLocaleString()} FCFA</p>
          </Card>
        </div>
      </div>

      {/* Payment Validator Component */}
      <PaymentValidator />
    </div>
  );
};
