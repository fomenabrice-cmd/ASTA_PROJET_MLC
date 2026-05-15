import React, { useMemo, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { FileText, Phone, Printer } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface Apprenant {
  id_asta: string;
  nom: string;
  prenom: string;
  telephone: string;
  formation_choisie: string;
}

export interface PackFormation {
  nom: string;
  prix_formation: number;
  prix_inscription: number;
  delai_tranches?: string;
}

export interface Paiement {
  id: string;
  date_heure: string;
  montant: number;
  motif: string;
  moyen: string;
  reliquat: number;
}

interface InvoiceProps {
  numeroFacture: string;
  dateEmission: string;
  apprenant: Apprenant;
  pack: PackFormation;
  historiquePaiements: Paiement[];
}

const AstaInvoice: React.FC<InvoiceProps> = ({
  numeroFacture,
  dateEmission,
  apprenant,
  pack,
  historiquePaiements,
}) => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);

  const totalFormation = Number(pack.prix_formation || 0);
  const totalInscription = Number(pack.prix_inscription || 0);
  const totalDu = totalFormation + totalInscription;
  const totalVerse = historiquePaiements.reduce((sum, p) => sum + Number(p.montant || 0), 0);
  const resteAPayerGlobal = Math.max(0, totalDu - totalVerse);

  const schedule = useMemo(() => {
    if (historiquePaiements.length === 0) {
      const tranche1 = totalInscription + Math.round(totalFormation * 0.5);
      const tranche2 = Math.max(0, totalDu - tranche1);
      return [
        { label: "Tranche 1 (A l'inscription)", amount: tranche1, due: 'J0' },
        { label: 'Tranche 2 (Sous 30 jours)', amount: tranche2, due: 'J30' },
      ];
    }

    const paidRegistration = historiquePaiements
      .filter((p) => (p.motif || '').toLowerCase().includes('inscription'))
      .reduce((sum, p) => sum + Number(p.montant || 0), 0);
    const tranche1Target = totalInscription + Math.round(totalFormation * 0.5);
    const alreadyPaid = totalVerse;
    return [
      { label: "Tranche 1 (A l'inscription)", amount: tranche1Target, due: 'J0', paid: Math.min(alreadyPaid, tranche1Target) },
      { label: 'Tranche 2 (Sous 30 jours)', amount: Math.max(0, totalDu - tranche1Target), due: 'J30', paid: Math.max(0, alreadyPaid - tranche1Target) },
      ...(paidRegistration > 0 ? [] : []),
    ];
  }, [historiquePaiements, totalDu, totalFormation, totalInscription, totalVerse]);

  const formatFCFA = (montant: number) =>
    new Intl.NumberFormat('fr-CM', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 })
      .format(Number(montant || 0))
      .replace('XAF', 'FCFA');

  const formatDateTime = (dateTimeStr: string) => {
    const date = new Date(dateTimeStr);
    if (Number.isNaN(date.getTime())) {
      return '-';
    }
    return (
      date.toLocaleDateString('fr-FR') +
      ' - ' +
      date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    );
  };

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `Facture_ASTA_${apprenant.nom}_${numeroFacture}`,
  });

  const generatePDF = async () => {
    const input = componentRef.current;
    if (!input) {
      return;
    }

    const actionsBlock = input.querySelector('.print-actions');
    if (actionsBlock) {
      actionsBlock.classList.add('hidden');
    }

    try {
      const canvas = await html2canvas(input, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      if (imgHeight <= pageHeight) {
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      } else {
        let heightLeft = imgHeight;
        let position = 0;
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        while (heightLeft > 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }
      }

      pdf.save(`Facture_ASTA_${apprenant.nom}_${numeroFacture}.pdf`);
    } finally {
      if (actionsBlock) {
        actionsBlock.classList.remove('hidden');
      }
    }
  };

  const sendWhatsApp = () => {
    const numeroWhatsApp = apprenant.telephone.replace(/[^\d]/g, '');
    const message =
      `Bonjour ${apprenant.prenom},\n` +
      `Voici le resume de votre facture ASTA N° ${numeroFacture}.\n` +
      `Total Du : ${formatFCFA(totalDu)}\n` +
      `Total Verse : ${formatFCFA(totalVerse)}\n` +
      `Reste a payer : ${formatFCFA(resteAPayerGlobal)}.\n` +
      `Bienvenue a ASTA Training Academy.`;
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/${numeroWhatsApp}?text=${encodedMessage}`, '_blank');
  };

  return (
    <div
      ref={componentRef}
      className="mx-auto bg-white text-slate-900 shadow-lg print:shadow-none"
      style={{ width: '210mm', minHeight: '297mm', padding: '12mm', fontFamily: 'Arial, sans-serif' }}
    >
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div className="print-actions mb-4 flex items-center justify-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 print:hidden">
        <button onClick={() => void handlePrint()} className="inline-flex items-center gap-2 rounded bg-[#1e40af] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700">
          <Printer size={16} />
          Imprimer
        </button>
        <button onClick={() => void generatePDF()} className="inline-flex items-center gap-2 rounded bg-[#ea580c] px-3 py-2 text-xs font-bold text-white hover:bg-orange-700">
          <FileText size={16} />
          PDF
        </button>
        <button onClick={sendWhatsApp} className="inline-flex items-center gap-2 rounded bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
          <Phone size={16} />
          WhatsApp
        </button>
      </div>

      <header className="mb-6 flex items-start justify-between border-b-2 border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <img src="/logo-asta.png" alt="Logo ASTA" className="h-16 w-auto object-contain" />
          <div>
            <h1 className="text-2xl font-black text-[#1e40af]">ASTA</h1>
            <p className="text-sm font-bold text-[#ea580c]">ArchiSoft Training Academy</p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-700">
          <p className="text-sm font-bold">ASTA Académie des Sciences & Techniques de l'Architecture</p>
          <p>Nkoabang, Yaoundé (Immeuble face Émergence Bar)</p>
          <p>WhatsApp : +237 687 397 992</p>
          <p>Email : astatrainingacademy7@gmail.com</p>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-4">
        <div className="rounded border border-slate-200 bg-slate-50 p-4 text-sm">
          <h2 className="mb-2 border-b border-slate-200 pb-1 text-base font-bold text-[#1e40af]">Détails de l'Apprenant</h2>
          <p><span className="font-semibold">Nom :</span> {apprenant.nom}</p>
          <p><span className="font-semibold">Prénom :</span> {apprenant.prenom}</p>
          <p><span className="font-semibold">ID Apprenant :</span> {apprenant.id_asta}</p>
          <p><span className="font-semibold">Formation :</span> {apprenant.formation_choisie}</p>
        </div>
        <div className="rounded border border-slate-200 bg-slate-50 p-4 text-right text-sm">
          <h2 className="mb-2 border-b border-slate-200 pb-1 text-base font-bold text-[#1e40af]">Références Facture</h2>
          <p className="text-xl font-black text-slate-900">N° {numeroFacture}</p>
          <p><span className="font-semibold">Date :</span> {dateEmission}</p>
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded border border-slate-200">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-[#1e40af] text-white">
              <th className="p-3 text-left">Désignation</th>
              <th className="p-3 text-center">{t('finance.invoice.quantity')}</th>
              <th className="p-3 text-right">Prix Unitaire (FCFA)</th>
              <th className="p-3 text-right">Total (FCFA)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-200">
              <td className="p-3">Frais d'Inscription</td>
              <td className="p-3 text-center">1</td>
              <td className="p-3 text-right">{formatFCFA(totalInscription)}</td>
              <td className="p-3 text-right">{formatFCFA(totalInscription)}</td>
            </tr>
            <tr className="border-t border-slate-200 bg-slate-50">
              <td className="p-3">{pack.nom}</td>
              <td className="p-3 text-center">1</td>
              <td className="p-3 text-right">{formatFCFA(totalFormation)}</td>
              <td className="p-3 text-right">{formatFCFA(totalFormation)}</td>
            </tr>
            <tr className="border-t border-slate-200 bg-orange-100">
              <td colSpan={3} className="p-3 text-right text-base font-black uppercase text-orange-900">{t('finance.invoice.total_to_pay')}</td>
              <td className="p-3 text-right text-base font-black text-orange-900">{formatFCFA(totalDu)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="mb-6 rounded border border-orange-200 bg-orange-50 p-4">
        <h3 className="mb-2 text-base font-bold text-[#ea580c]">Échéancier des Tranches</h3>
        <div className="space-y-1 text-sm text-slate-700">
          {schedule.map((item) => (
            <p key={item.label}>
              <span className="font-semibold">{item.label}</span> : {formatFCFA(item.amount)} ({item.due})
            </p>
          ))}
          {pack.delai_tranches ? <p className="pt-1 text-xs text-slate-500">{pack.delai_tranches}</p> : null}
        </div>
      </section>

      <section className="mb-6">
        <h3 className="mb-2 border-b border-slate-200 pb-1 text-base font-bold text-[#1e40af]">Historique des versements</h3>
        <div className="overflow-hidden rounded border border-slate-200">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="p-2 text-left">Date & Heure</th>
                <th className="p-2 text-left">Type de Paiement</th>
                <th className="p-2 text-left">Mode</th>
                <th className="p-2 text-right">{t('finance.invoice.amount_paid')}</th>
                <th className="p-2 text-right">{t('finance.invoice.remaining_to_pay')}</th>
              </tr>
            </thead>
            <tbody>
              {historiquePaiements.length > 0 ? (
                historiquePaiements.map((paiement, index) => (
                  <tr key={paiement.id} className={cn('border-t border-slate-200', index % 2 === 1 && 'bg-slate-50')}>
                    <td className="p-2">{formatDateTime(paiement.date_heure)}</td>
                    <td className="p-2">{paiement.motif}</td>
                    <td className="p-2 uppercase">{paiement.moyen}</td>
                    <td className="p-2 text-right font-semibold text-emerald-700">{formatFCFA(paiement.montant)}</td>
                    <td className="p-2 text-right font-semibold">{formatFCFA(paiement.reliquat)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-4 text-center italic text-slate-500">
                    Aucun paiement enregistré pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-4 text-xs text-slate-600">
        <div className="col-span-2 space-y-1">
          <p className="font-semibold text-slate-800">Conditions de paiement :</p>
          <p>{t('finance.invoice.footer_line1')}</p>
          <p className="italic">{t('finance.invoice.footer_line2')}</p>
        </div>
        <div className="rounded border border-slate-200 bg-slate-50 p-3 text-center">
          <p className="mb-10 font-bold uppercase">Cachet & Signature</p>
        </div>
      </footer>
    </div>
  );
};

export default AstaInvoice;

