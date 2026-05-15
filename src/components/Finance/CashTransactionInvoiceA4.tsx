import React from 'react';
import { Download, Printer, Send, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { formatFCFA } from '@/src/lib/utils';
import type { EnrollmentRecord, PaymentRecord, StudentRecord } from '@/src/types/asta';

interface CashTransactionInvoiceA4Props {
  data: {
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
  };
  onClose: () => void;
}

export const CashTransactionInvoiceA4: React.FC<CashTransactionInvoiceA4Props> = ({ data, onClose }) => {
  const { t } = useTranslation();
  const { transaction, enrollment, student, allPayments, summary } = data;

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsApp = () => {
    if (!student.phone) return;
    
    const message = `Bonjour ${student.fullName},
Voici le reçu de votre paiement chez ASTA Training Academy.
Référence: ${transaction.reference || transaction.id.slice(0, 8)}
Montant payé: ${formatFCFA(transaction.amount)}
Reste à payer: ${formatFCFA(summary.balanceAfter)}
Merci de votre confiance !`;
    
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/${student.phone.replace(/\s/g, '')}?text=${encodedMessage}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm print:static print:bg-white print:p-0">
      <div className="relative flex h-full w-full flex-col bg-slate-100 print:h-auto print:bg-white">
        {/* Header Actions - Hidden on Print */}
        <div className="flex items-center justify-between border-b bg-white px-6 py-4 shadow-sm print:hidden">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">{t('finance.invoice.document_preview')}</h2>
            <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500">
              Format A4 Professionnel
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="h-9 gap-2 border-slate-200" onClick={handlePrint}>
              <Printer size={16} /> Imprimer
            </Button>
            {student.phone && (
              <Button className="h-9 gap-2 bg-emerald-600 hover:bg-emerald-700" onClick={handleWhatsApp}>
                <Send size={16} /> WhatsApp
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full hover:bg-slate-100" onClick={onClose}>
              <X size={20} />
            </Button>
          </div>
        </div>

        {/* Scrollable Area for Preview */}
        <div className="flex-1 overflow-y-auto p-8 print:overflow-visible print:p-0">
          {/* A4 Page Container */}
          <div id="invoice-a4" className="mx-auto bg-white shadow-2xl print:shadow-none" style={{ width: '210mm', minHeight: '297mm', padding: '20mm' }}>
            
            {/* Invoice Header */}
            <div className="flex justify-between border-b-2 border-slate-900 pb-8">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-[100px] w-[100px] items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm">
                    <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-black tracking-tighter text-slate-900">ASTA TRAINING ACADEMY</h1>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Excellence en Formation BIM & Architecture</p>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-slate-600">
                  <p>{t('finance.invoice.address_line1')}</p>
                  <p>{t('finance.invoice.address_line2')}</p>
                  <p>Tél: +237 6XX XXX XXX</p>
                  <p>Email: contact@asta-academy.cm</p>
                </div>
              </div>
              <div className="text-right">
                <div className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-white">
                  <h2 className="text-xl font-black uppercase tracking-widest">
                    {summary.balanceAfter === 0 ? 'FACTURE' : 'REÇU DE CAISSE'}
                  </h2>
                </div>
                <div className="mt-4 space-y-1 text-sm">
                  <p className="font-bold text-slate-900">N° {transaction.reference || transaction.id.slice(0, 8).toUpperCase()}</p>
                  <p className="text-slate-500">Date: {new Date(transaction.paymentDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                  <p className="text-slate-500">Heure: {new Date(transaction.paymentDate).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            </div>

            {/* Client & Info Section */}
            <div className="mt-10 grid grid-cols-2 gap-12">
              <div className="space-y-4">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Informations du Payeur</h3>
                <div className="space-y-2">
                  <p className="text-lg font-black text-slate-900">{student.fullName}</p>
                  <div className="space-y-1 text-xs text-slate-600">
                    <p><span className="font-bold">ID:</span> {student.studentCode}</p>
                    <p><span className="font-bold">Tél:</span> {student.phone || t('finance.invoice.email_unknown')}</p>
                    <p><span className="font-bold">Email:</span> {student.email || t('finance.invoice.email_unknown')}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('finance.invoice.academic_details')}</h3>
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-900">{enrollment.trainingTitle}</p>
                  <div className="space-y-1 text-xs text-slate-600">
                    <p><span className="font-bold">Session:</span> {enrollment.sessionName || 'Standard'}</p>
                    <p><span className="font-bold">Statut:</span> {enrollment.paymentStatus === 'paid' ? t('finance.invoice.status_paid') : t('finance.invoice.status_partial')}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Transaction Table */}
            <div className="mt-12">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-900 bg-slate-50 text-left">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-slate-900">Désignation / Motif</th>
                    <th className="px-4 py-3 text-right text-[10px] font-black uppercase tracking-widest text-slate-900">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="px-4 py-6">
                      <p className="font-bold text-slate-900">{transaction.notes || 'Paiement de formation'}</p>
                      <p className="mt-1 text-[10px] text-slate-500 italic">Mode de paiement: {transaction.paymentMethod.toUpperCase()}</p>
                    </td>
                    <td className="px-4 py-6 text-right font-black text-slate-900">
                      {formatFCFA(transaction.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="mt-8 flex justify-end">
              <div className="w-80 space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('finance.invoice.total_due')}</span>
                  <span className="font-bold text-slate-900">{formatFCFA(summary.totalDue)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('finance.invoice.already_paid')}</span>
                  <span className="font-bold text-slate-900">{formatFCFA(summary.paidBefore)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-3 text-sm">
                  <span className="font-bold text-slate-900">{t('finance.invoice.paid_today')}</span>
                  <span className="font-black text-emerald-600">{formatFCFA(summary.paidNow)}</span>
                </div>
                <div className="flex justify-between rounded-lg bg-slate-900 p-3 text-white">
                  <span className="text-xs font-bold uppercase tracking-widest">{t('finance.invoice.remaining_to_pay')}</span>
                  <span className="text-lg font-black">{formatFCFA(summary.balanceAfter)}</span>
                </div>
              </div>
            </div>

            {/* Payment History */}
            <div className="mt-16 space-y-4">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Historique des versements</h3>
              <div className="space-y-2">
                {allPayments.map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-50 bg-slate-50/50 px-4 py-2 text-[10px]">
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-slate-400">#{idx + 1}</span>
                      <span className="text-slate-600">{new Date(p.paymentDate).toLocaleDateString('fr-FR')}</span>
                      <span className="font-medium text-slate-500 italic">{p.notes || 'Versement'}</span>
                    </div>
                    <span className="font-black text-slate-900">{formatFCFA(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="mt-20 grid grid-cols-2 gap-12 text-center">
              <div className="space-y-12">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Signature Caissier</p>
                <div className="mx-auto h-20 w-40 border-b border-dashed border-slate-300"></div>
              </div>
              <div className="space-y-12">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Signature Client</p>
                <div className="mx-auto h-20 w-40 border-b border-dashed border-slate-300"></div>
              </div>
            </div>

            <div className="mt-20 border-t border-slate-100 pt-8 text-center">
              <p className="text-[10px] font-medium text-slate-400 italic">
                Ce document tient lieu de justificatif de paiement. Merci de le conserver précieusement.
                <br />
                ASTA Training Academy - Votre partenaire BIM au Cameroun.
              </p>
            </div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body * {
            visibility: hidden;
          }
          #invoice-a4, #invoice-a4 * {
            visibility: visible;
          }
          #invoice-a4 {
            position: absolute;
            left: 0;
            top: 0;
            width: 210mm;
            height: 297mm;
            margin: 0;
            padding: 20mm;
            box-shadow: none;
          }
          @page {
            size: A4;
            margin: 0;
          }
        }
      `}} />
    </div>
  );
};
