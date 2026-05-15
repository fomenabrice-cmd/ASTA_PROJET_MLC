import React from 'react';
import { useTranslation } from 'react-i18next';
import { useConnectivity, ConnectivityState } from '@/src/hooks/useConnectivity';
import { WifiOff, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const ConnectivityBadge: React.FC = () => {
  const { t } = useTranslation();
  const status = useConnectivity();

  const config: Record<
    ConnectivityState,
    { color: string; icon: React.ComponentType<{ size?: number; className?: string }>; label: string; bg: string; border: string }
  > = {
    online: {
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: CheckCircle2,
      label: t('common.connectivity.online'),
    },
    weak: {
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      icon: AlertTriangle,
      label: t('common.connectivity.weak'),
    },
    offline: {
      color: 'text-red-600',
      bg: 'bg-red-50',
      border: 'border-red-200',
      icon: WifiOff,
      label: t('common.connectivity.offline'),
    },
  };

  const current = config[status];
  const Icon = current.icon;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={status}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        className={`flex items-center gap-2 rounded-full border ${current.border} ${current.bg} px-3 py-1.5 transition-all duration-300`}
        title={current.label}
      >
        <div className="relative flex items-center justify-center">
          <Icon size={14} className={current.color} />
          {status === 'online' ? <span className="absolute h-2 w-2 rounded-full bg-emerald-500/20" /> : null}
        </div>

        <span className={`hidden text-[10px] font-black uppercase tracking-widest sm:inline-block ${current.color}`}>
          {current.label}
        </span>

        <div className="ml-1 flex h-2.5 items-end gap-0.5">
          {[1, 2, 3].map((bar) => (
            <div
              key={bar}
              className={`w-0.5 rounded-full transition-colors ${
                status === 'offline' ? 'bg-slate-300' : status === 'weak' && bar > 1 ? 'bg-slate-300' : current.color.replace('text', 'bg')
              }`}
              style={{ height: `${bar * 30 + 40}%` }}
            />
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
