import React, { useEffect, useState } from 'react';
import { motion, useSpring, useTransform, AnimatePresence } from 'framer-motion';
import { formatFCFA } from '@/src/lib/utils';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface AnimatedBalanceProps {
  value: number;
  lastChange?: {
    amount: number;
    type: 'in' | 'out';
  } | null;
}

export const AnimatedBalance: React.FC<AnimatedBalanceProps> = ({ value, lastChange }) => {
  const spring = useSpring(0, { stiffness: 50, damping: 15 });
  const displayValue = useTransform(spring, (current) => formatFCFA(Math.round(current)));

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  return (
    <div className="relative flex flex-col items-center justify-center py-8">
      <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">
        Solde Actuel en Caisse
      </div>
      
      <motion.div 
        className="text-5xl font-black tracking-tighter text-slate-900"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
      >
        <motion.span>{displayValue}</motion.span>
      </motion.div>

      <AnimatePresence>
        {lastChange && (
          <motion.div
            initial={{ y: 20, opacity: 0, scale: 0.5 }}
            animate={{ y: -40, opacity: 1, scale: 1 }}
            exit={{ y: -80, opacity: 0 }}
            className={`absolute flex items-center gap-2 rounded-full px-4 py-2 font-black shadow-xl backdrop-blur-md ${
              lastChange.type === 'in' 
                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
            }`}
          >
            {lastChange.type === 'in' ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
            <span className="text-lg">
              {lastChange.type === 'in' ? '+' : '-'} {formatFCFA(lastChange.amount)}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
