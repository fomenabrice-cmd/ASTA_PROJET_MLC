import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { motion } from 'framer-motion';
import AstaInvoice, { Apprenant, PackFormation, Paiement } from '@/src/components/Finance/AstaInvoice';
import { RegistrationPayment } from '@/src/context/RegistrationContext';

interface InvoiceModalProps {
  student: RegistrationPayment;
  type: 'registration' | 'tuition';
  onClose: () => void;
}

function splitName(fullName: string) {
  const value = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!value) {
    return { nom: '-', prenom: '-' };
  }
  const parts = value.split(' ');
  if (parts.length === 1) {
    return { nom: parts[0], prenom: '-' };
  }
  return { nom: parts[0], prenom: parts.slice(1).join(' ') };
}

function formatDate(date?: string) {
  if (!date) {
    return new Date().toLocaleDateString('fr-FR');
  }
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? new Date().toLocaleDateString('fr-FR') : parsed.toLocaleDateString('fr-FR');
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ student, type, onClose }) => {
  const { nom, prenom } = splitName(student.studentName);
  const invoiceDate = formatDate();
  const invoiceNumber = `FACT-${new Date().getFullYear()}-${String(student.studentId).replace(/\D/g, '').slice(-3) || '001'}`;

  const apprenant: Apprenant = {
    id_asta: student.studentId,
    nom,
    prenom,
    telephone: student.phone || '',
    formation_choisie: student.packName || 'Design Architectural DAA',
  };

  const pack: PackFormation = {
    nom: `Pack Formation 60 Jours (${student.packName || 'Archicad, Lumion, Twinmotion'})`,
    prix_formation: Number(student.packPrice || 0),
    prix_inscription: 15000,
    delai_tranches: '2 Tranches (J0, J30)',
  };

  const historiquePaiements: Paiement[] = useMemo(() => {
    const ordered = [...(student.paymentHistory || [])].sort(
      (left, right) => new Date(left.date).getTime() - new Date(right.date).getTime()
    );

    const totalDue = pack.prix_formation + pack.prix_inscription;
    let cumulative = 0;

    return ordered.map((payment) => {
      cumulative += Number(payment.amount || 0);
      const reliquat = Math.max(0, totalDue - cumulative);
      const motif =
        payment.type === 'registration'
          ? 'Inscription'
          : type === 'tuition'
            ? 'Acompte Tranche'
            : 'Paiement';
      return {
        id: payment.id,
        date_heure: payment.date,
        montant: Number(payment.amount || 0),
        motif,
        moyen: payment.method || 'Especes',
        reliquat,
      };
    });
  }, [pack.prix_formation, pack.prix_inscription, student.paymentHistory, type]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative max-h-[95vh] w-full max-w-[1200px] overflow-auto rounded-2xl bg-white p-4"
      >
        <button
          onClick={onClose}
          className="sticky left-full top-0 z-20 ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow hover:bg-slate-100"
        >
          <X size={18} />
        </button>

        <AstaInvoice
          numeroFacture={invoiceNumber}
          dateEmission={invoiceDate}
          apprenant={apprenant}
          pack={pack}
          historiquePaiements={historiquePaiements}
        />
      </motion.div>
    </div>
  );
};

