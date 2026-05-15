import React, { useState } from 'react';
import { X, Check, AlertCircle, TrendingUp, TrendingDown, ArrowRight, User, Tag, CreditCard, Calendar, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { formatFCFA, cn } from '@/src/lib/utils';
import type { CashTransactionRecord } from '@/src/types/asta';

interface CashValidationModalProps {
  transaction: CashTransactionRecord;
  currentBalance: number;
  onClose: () => void;
  onApprove: (id: string) => Promise<void>;
  onReject: (id: string) => Promise<void>;
}

export const CashValidationModal: React.FC<CashValidationModalProps> = ({ 
  transaction, 
  currentBalance, 
  onClose, 
  onApprove, 
  onReject 
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null);

  const simulatedBalance = transaction.type === 'in' 
    ? currentBalance + transaction.amount 
    : currentBalance - transaction.amount;

  const isInsufficient = transaction.type === 'out' && currentBalance < transaction.amount;

  const handleAction = async (action: 'approve' | 'reject') => {
    if (action === 'approve' && isInsufficient) return;
    setLoading(action);
    try {
      if (action === 'approve') await onApprove(transaction.id);
      else await onReject(transaction.id);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg",
              transaction.type === 'in' ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"
            )}>
              {transaction.type === 'in' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            </div>
            <h2 className="text-sm font-black uppercase tracking-tight text-slate-900">Validation Transaction</h2>
          </div>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-slate-100 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Main Info */}
          <div className="text-center space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{t('finance.transaction_modal.operation_amount')}</p>
            <p className={cn(
              "text-4xl font-black tracking-tighter",
              transaction.type === 'in' ? "text-emerald-600" : "text-rose-600"
            )}>
              {transaction.type === 'in' ? '+' : '-'} {formatFCFA(transaction.amount)}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500">
              {transaction.label}
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-400">
                <Tag size={10} /> Catégorie
              </div>
              <p className="text-xs font-bold text-slate-700 capitalize">{transaction.category}</p>
            </div>
            <div className="space-y-1 text-right">
              <div className="flex items-center justify-end gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-400">
                <CreditCard size={10} /> Mode
              </div>
              <p className="text-xs font-bold text-slate-700 uppercase">{transaction.paymentMethod}</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-400">
                <User size={10} /> {t('finance.transaction_modal.concerned')}
              </div>
              <p className="text-xs font-bold text-slate-700">{transaction.personName || 'N/A'}</p>
            </div>
            <div className="space-y-1 text-right">
              <div className="flex items-center justify-end gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-400">
                <Calendar size={10} /> Date
              </div>
              <p className="text-xs font-bold text-slate-700">{new Date(transaction.createdAt).toLocaleDateString('fr-FR')}</p>
            </div>
            {transaction.note && (
              <div className="col-span-2 space-y-1 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-400">
                  <FileText size={10} /> Note
                </div>
                <p className="text-[10px] font-medium text-slate-500 leading-relaxed italic">"{transaction.note}"</p>
              </div>
            )}
          </div>

          {/* Balance Impact Simulation */}
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Impact sur la caisse</p>
            <div className="flex items-center justify-between rounded-2xl border-2 border-dashed border-slate-100 p-4">
              <div className="text-center">
                <p className="text-[8px] font-bold text-slate-400 uppercase">Ancien Solde</p>
                <p className="text-sm font-black text-slate-600">{formatFCFA(currentBalance)}</p>
              </div>
              <div className="text-slate-300">
                <ArrowRight size={20} />
              </div>
              <div className="text-center">
                <p className="text-[8px] font-bold text-slate-400 uppercase">Nouveau Solde</p>
                <p className={cn(
                  "text-lg font-black",
                  transaction.type === 'in' ? "text-emerald-600" : "text-rose-600"
                )}>
                  {formatFCFA(simulatedBalance)}
                </p>
              </div>
            </div>
          </div>

          {/* Warning / Error */}
          {isInsufficient ? (
            <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-3 text-rose-700 border border-rose-100">
              <AlertCircle size={18} className="shrink-0" />
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase">Solde Insuffisant</p>
                <p className="text-[10px] font-medium leading-relaxed">
                  Cette sortie ne peut pas être validée car elle dépasse le solde actuel de la caisse ({formatFCFA(currentBalance)}).
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-amber-700">
              <AlertCircle size={18} className="shrink-0" />
              <p className="text-[10px] font-medium leading-relaxed">
                Cette action est irréversible. La validation mettra immédiatement à jour le solde réel de la caisse.
              </p>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              disabled={!!loading}
              onClick={() => handleAction('reject')}
              className="flex-1 h-12 rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 font-black uppercase tracking-widest text-[10px]"
            >
              {loading === 'reject' ? '...' : 'Rejeter'}
            </Button>
            <Button
              disabled={!!loading || isInsufficient}
              onClick={() => handleAction('approve')}
              className={cn(
                "flex-1 h-12 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg transition-all",
                isInsufficient 
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none" 
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-slate-200"
              )}
            >
              {loading === 'approve' ? 'Validation...' : 'Valider'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
