import React, { useState } from 'react';
import { X, Plus, Minus, Info, Calendar, CreditCard, Tag, User, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { cn, formatFCFA } from '@/src/lib/utils';

interface CashTransactionModalProps {
  type: 'in' | 'out';
  currentBalance: number;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
}

export const CashTransactionModal: React.FC<CashTransactionModalProps> = ({ type, currentBalance, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    amount: '',
    label: '',
    category: 'divers',
    paymentMethod: 'cash',
    reference: '',
    personName: '',
    note: '',
    date: new Date().toISOString().split('T')[0],
  });

  const isInsufficient = type === 'out' && Number(formData.amount) > currentBalance;

  const categories = [
    { id: 'formation', label: 'Formation' },
    { id: 'inscription', label: 'Inscription' },
    { id: 'materiel', label: 'Matériel' },
    { id: 'salaire', label: 'Salaire' },
    { id: 'transport', label: 'Transport' },
    { id: 'divers', label: 'Divers' },
  ];

  const paymentMethods = [
    { id: 'cash', label: 'Cash' },
    { id: 'mobile_money', label: 'Mobile Money' },
    { id: 'bank_transfer', label: 'Virement' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || !formData.label || isInsufficient) return;

    setLoading(true);
    try {
      await onSubmit({
        ...formData,
        type,
        amount: Number(formData.amount),
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className={cn(
          "flex items-center justify-between px-6 py-6 text-white",
          type === 'in' ? "bg-emerald-600" : "bg-rose-600"
        )}>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
              {type === 'in' ? <Plus size={24} /> : <Minus size={24} />}
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">
                {type === 'in' ? 'Entrée de Caisse' : 'Sortie de Caisse'}
              </h2>
              <p className="text-xs font-medium opacity-80">{t('finance.transaction_modal.manual_operation')}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10 transition-colors">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Balance Info for Out */}
          {type === 'out' && (
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Solde disponible</span>
                <span className="text-sm font-black text-slate-900">{formatFCFA(currentBalance)}</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 italic">{t('finance.transaction_modal.max_amount_hint')}</p>
            </div>
          )}

          {/* Amount Section */}
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Montant (FCFA)</label>
            <div className="relative">
              <input
                type="number"
                required
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                placeholder="0"
                className={cn(
                  "w-full rounded-2xl border-2 px-5 py-4 text-2xl font-black focus:bg-white focus:outline-none transition-all",
                  isInsufficient 
                    ? "border-rose-200 bg-rose-50 text-rose-900 focus:border-rose-500" 
                    : "border-slate-100 bg-slate-50 text-slate-900 focus:border-slate-900"
                )}
              />
              <div className="absolute right-5 top-1/2 -translate-y-1/2 font-black text-slate-300">FCFA</div>
            </div>
            {isInsufficient && (
              <div className="flex items-center gap-1.5 text-rose-600">
                <AlertTriangle size={14} />
                <p className="text-[10px] font-bold">Le montant dépasse le solde disponible ({formatFCFA(currentBalance)})</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Label */}
            <div className="col-span-2 space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <Info size={12} /> {t('finance.transaction_modal.label')}
              </label>
              <input
                type="text"
                required
                value={formData.label}
                onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                placeholder="Ex: Achat fournitures bureau"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all"
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <Tag size={12} /> Catégorie
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all"
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <CreditCard size={12} /> Mode
              </label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all"
              >
                {paymentMethods.map(m => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* Person Name */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <User size={12} /> {t('finance.transaction_modal.concerned')}
              </label>
              <input
                type="text"
                value={formData.personName}
                onChange={(e) => setFormData({ ...formData, personName: e.target.value })}
                placeholder="Nom complet"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all"
              />
            </div>

            {/* Date */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <Calendar size={12} /> Date
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Note / Description</label>
            <textarea
              value={formData.note}
              onChange={(e) => setFormData({ ...formData, note: e.target.value })}
              rows={2}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none transition-all resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 rounded-2xl py-6 font-black uppercase tracking-widest"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className={cn(
                "flex-1 rounded-2xl py-6 font-black uppercase tracking-widest text-white shadow-lg transition-all active:scale-95",
                type === 'in' ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200" : "bg-rose-600 hover:bg-rose-700 shadow-rose-200"
              )}
            >
              {loading ? 'Enregistrement...' : 'Confirmer'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
