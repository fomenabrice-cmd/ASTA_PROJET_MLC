import React, { useMemo, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { CalendarDays, CreditCard, MapPin, Printer, QrCode, UserRound, X } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { formatFCFA } from '@/src/lib/utils';

export interface StudentIdentityCardData {
  studentName: string;
  studentCode: string;
  trainingTitle: string;
  sessionName?: string;
  sessionStartDate?: string;
  sessionEndDate?: string;
  avatarUrl?: string | null;
  balanceDue?: number;
  paymentStatus?: string;
  preferredSchedule?: string;
  centerLabel?: string;
}

interface StudentIdentityCardModalProps {
  open: boolean;
  data: StudentIdentityCardData | StudentIdentityCardData[] | null;
  onClose: () => void;
}

function formatDate(date?: string) {
  if (!date) {
    return '--/--/----';
  }
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return '--/--/----';
  }
  return parsed.toLocaleDateString('fr-FR');
}

function getInstallmentDeadlines(startDate?: string, endDate?: string) {
  if (!startDate && !endDate) {
    return {
      first: '--/--/----',
      second: '--/--/----',
    };
  }

  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  if (!start || Number.isNaN(start.getTime())) {
    return {
      first: formatDate(endDate),
      second: formatDate(endDate),
    };
  }

  if (!end || Number.isNaN(end.getTime())) {
    const first = new Date(start);
    first.setDate(first.getDate() + 30);
    const second = new Date(start);
    second.setDate(second.getDate() + 60);
    return {
      first: formatDate(first.toISOString()),
      second: formatDate(second.toISOString()),
    };
  }

  const midpoint = new Date((start.getTime() + end.getTime()) / 2);
  return {
    first: formatDate(midpoint.toISOString()),
    second: formatDate(end.toISOString()),
  };
}

const SingleCardView: React.FC<{ data: StudentIdentityCardData }> = ({ data }) => {
  const qrValue = useMemo(() => {
    return JSON.stringify({
      studentCode: data.studentCode,
      studentName: data.studentName,
      trainingTitle: data.trainingTitle,
      sessionName: data.sessionName,
      sessionStartDate: data.sessionStartDate,
      sessionEndDate: data.sessionEndDate,
      paymentStatus: data.paymentStatus,
    });
  }, [data]);

  const qrSrc = useMemo(() => {
    if (!qrValue) {
      return '';
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrValue)}`;
  }, [qrValue]);

  const deadlines = useMemo(
    () => getInstallmentDeadlines(data.sessionStartDate, data.sessionEndDate),
    [data.sessionEndDate, data.sessionStartDate]
  );

  return (
    <div
      className="relative min-h-[860px] overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.09),_transparent_34%),linear-gradient(135deg,_#f8fafc_0%,_#fff7ed_18%,_#ffffff_55%,_#eff6ff_100%)]"
      style={{ pageBreakAfter: 'always', breakAfter: 'page' }}
    >
      <div className="absolute inset-y-0 left-0 w-[28%] bg-[linear-gradient(180deg,_#123b7a_0%,_#0b2b58_100%)]" />
      <div className="absolute left-[21%] top-0 h-full w-8 -skew-x-[14deg] bg-[#f97316]" />
      <div className="absolute right-0 top-0 h-full w-[32%] bg-[radial-gradient(circle_at_bottom_right,_rgba(30,64,175,0.25),_transparent_45%)]" />
      <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'linear-gradient(45deg, #1e3a8a 12%, transparent 12%, transparent 50%, #1e3a8a 50%, #1e3a8a 62%, transparent 62%, transparent 100%)', backgroundSize: '28px 28px' }} />

      <div className="relative z-10 flex min-h-[860px] flex-col px-14 py-12">
        <div className="flex items-start justify-between">
          <div className="flex gap-10">
            <div className="w-[280px] shrink-0">
              <div className="mb-8 text-[#f6b36a]">
                <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA" className="h-24 w-auto object-contain opacity-80 mix-blend-screen" />
              </div>
              <div className="overflow-hidden rounded-[22px] border-[8px] border-white/85 bg-white shadow-2xl">
                {data.avatarUrl ? (
                  <img src={data.avatarUrl} alt={data.studentName} className="h-[280px] w-full object-cover" />
                ) : (
                  <div className="flex h-[280px] items-center justify-center bg-slate-100 text-slate-400">
                    <UserRound size={84} />
                  </div>
                )}
              </div>
            </div>

            <div className="pt-28">
              <h1 className="max-w-[700px] text-6xl font-black tracking-tight text-[#0f2f62]">{data.studentName}</h1>
              <p className="mt-5 text-4xl font-light text-slate-700">{data.trainingTitle}</p>
              <p className="mt-5 text-[48px] font-medium text-slate-800">
                ID Etudiant: <span className="font-black text-[#0f2f62]">{data.studentCode || 'EN COURS'}</span>
              </p>
              {data.centerLabel ? (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-sm font-bold uppercase tracking-widest text-slate-500">
                  <MapPin size={14} />
                  {data.centerLabel}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col items-end gap-5 text-right">
            <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Training Academy" className="h-36 w-auto object-contain" />
            <div className="rounded-2xl border border-slate-200 bg-white/70 px-5 py-3 shadow-sm">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">Statut paiement</p>
              <p className="mt-1 text-2xl font-black text-[#0f2f62]">{data.paymentStatus || 'En cours'}</p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex items-center gap-4 rounded-l-full rounded-r-2xl bg-white/85 px-8 py-4 shadow-sm">
          <span className="rounded-full bg-[#0f2f62] px-6 py-2 text-3xl font-black uppercase tracking-wide text-white">Session</span>
          <span className="text-[34px] font-medium text-slate-700">{formatDate(data.sessionStartDate)}</span>
          <span className="text-[34px] font-black text-[#8a5a18]">▸</span>
          <span className="text-[34px] font-black text-[#8a5a18]">{formatDate(data.sessionEndDate)}</span>
          {data.sessionName ? (
            <span className="ml-4 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold uppercase tracking-widest text-slate-500">
              {data.sessionName}
            </span>
          ) : null}
        </div>

        <div className="mt-10 grid grid-cols-[1.65fr_0.65fr] gap-8">
          <div className="rounded-[28px] border border-white/70 bg-white/80 p-8 shadow-sm">
            <p className="text-[24px] font-black text-[#b45309]">Prochain delai de paiement :</p>
            <div className="mt-8 space-y-6 text-[26px] text-slate-800">
              <div className="flex items-center gap-4">
                <span className="w-[260px] font-medium">1ere tranche jusqu&apos;au :</span>
                <span className="rounded-2xl border-2 border-dashed border-slate-300 px-5 py-3 font-black tracking-wide">
                  {deadlines.first}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="w-[260px] font-medium">2eme tranche jusqu&apos;au :</span>
                <span className="rounded-2xl border-2 border-dashed border-slate-300 px-5 py-3 font-black tracking-wide">
                  {deadlines.second}
                </span>
              </div>
            </div>

            <div className="mt-10 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
              <CreditCard size={26} className="text-amber-600" />
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-600">Reste a payer</p>
                <p className="text-2xl font-black text-amber-900">{formatFCFA(Math.max(data.balanceDue || 0, 0))}</p>
              </div>
            </div>

            {data.preferredSchedule ? (
              <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">
                <CalendarDays size={22} className="text-[#0f2f62]" />
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Horaire</p>
                  <p className="text-lg font-black text-slate-900">{data.preferredSchedule}</p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col items-center justify-between rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-sm">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {qrSrc ? (
                <img src={qrSrc} alt={`QR ${data.studentCode}`} className="h-[230px] w-[230px] object-contain" />
              ) : (
                <div className="flex h-[230px] w-[230px] items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <QrCode size={72} />
                </div>
              )}
            </div>
            <div className="w-full rounded-2xl bg-[#0f2f62] px-5 py-4 text-white">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-blue-200">Verification</p>
              <p className="mt-2 text-lg font-black">{data.studentCode}</p>
            </div>
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between pt-8">
          <div className="max-w-[760px]">
            <p className="text-sm font-bold uppercase tracking-[0.22em] text-slate-400">ASTA Training Academy</p>
            <p className="mt-2 text-base font-medium text-slate-600">
              Carte generee a partir des informations de session, d inscription et de paiement actuellement en base.
            </p>
          </div>
          <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Training Academy" className="h-28 w-auto object-contain opacity-90" />
        </div>
      </div>
    </div>
  );
};

export const StudentIdentityCardModal: React.FC<StudentIdentityCardModalProps> = ({ open, data, onClose }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const dataArray = useMemo(() => (Array.isArray(data) ? data : data ? [data] : []), [data]);
  
  const handlePrint = useReactToPrint({
    contentRef: cardRef,
    documentTitle: dataArray.length === 1 ? `Carte_Eleve_${dataArray[0].studentCode || dataArray[0].studentName}` : 'Cartes_Eleves_ASTA',
  });

  if (!open || dataArray.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm print:static print:bg-white print:p-0">
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[28px] bg-slate-100 shadow-2xl print:h-auto print:rounded-none print:bg-white print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 print:hidden">
          <div>
            <h2 className="text-lg font-black text-slate-900">Carte eleve</h2>
            <p className="text-xs font-medium text-slate-500">Apercu imprimable avec les informations reelles de l apprenant.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="gap-2 border-slate-200" onClick={() => void handlePrint()}>
              <Printer size={16} />
              Imprimer
            </Button>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={onClose}>
              <X size={18} />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 print:overflow-visible print:bg-white print:p-0">
          <div
            ref={cardRef}
            className="student-card-print mx-auto overflow-hidden rounded-[40px] bg-slate-100 text-slate-900 shadow-2xl print:rounded-none print:shadow-none print:bg-transparent"
            style={{ width: '1480px', maxWidth: '100%', minHeight: '860px' }}
          >
            <div className="flex flex-col gap-12 print:gap-0 bg-slate-100 print:bg-transparent">
              {dataArray.map((cardData, index) => (
                <div key={`${cardData.studentCode}-${index}`} className="overflow-hidden rounded-[40px] bg-white print:rounded-none">
                  <SingleCardView data={cardData} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body * {
            visibility: hidden;
          }
          #root, #root * {
            visibility: hidden;
          }
          .student-card-print, .student-card-print * {
            visibility: visible;
          }
          .student-card-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 0;
          }
          @page {
            size: A4 landscape;
            margin: 0;
          }
        }
      ` }} />
    </div>
  );
};
