import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Building2, Users, Target, ShieldCheck } from 'lucide-react';

interface AboutViewProps {
  onBack: () => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ onBack }) => {
  const { t } = useTranslation();

  return (
    <div className="pt-32 pb-24 px-6 md:px-12 max-w-5xl mx-auto min-h-screen">
      <button 
        onClick={onBack}
        className="mb-8 flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft size={16} /> Retour à l'accueil
      </button>

      <div className="space-y-12">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-black text-slate-900 md:text-5xl tracking-tight">À Propos de <span className="text-blue-600">ASTA Academy</span></h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto font-medium">
            ASTA ArchiSoft Training Academy est un centre de formation professionnelle d'excellence dédié aux métiers de l'ingénierie, de l'architecture et du numérique.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
              <Target size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-900">Notre Mission</h3>
            <p className="text-slate-600 leading-relaxed">
              Doter les professionnels et les étudiants des compétences techniques et pratiques les plus pointues du marché. Nous formons sur les logiciels métiers de dernière génération avec des cas pratiques issus directement du monde de l'entreprise.
            </p>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
              <ShieldCheck size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-900">Notre Vision</h3>
            <p className="text-slate-600 leading-relaxed">
              Devenir le pôle d'excellence en Afrique Centrale pour la formation technique continue. Nous croyons en une pédagogie axée sur la pratique (90% de pratique, 10% de théorie) pour garantir une insertion professionnelle immédiate.
            </p>
          </div>
        </div>

        <div className="bg-slate-900 text-white p-8 md:p-12 rounded-[2.5rem] relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-blue-600/30 blur-3xl rounded-full"></div>
          <h3 className="text-2xl font-black mb-6 relative z-10">Pourquoi nous choisir ?</h3>
          <div className="grid sm:grid-cols-2 gap-6 relative z-10">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="text-blue-500 mt-1" size={20} />
              <div>
                <h4 className="font-bold text-slate-100">Formateurs Experts</h4>
                <p className="text-sm text-slate-400 mt-1">Tous nos formateurs sont des professionnels en activité avec plusieurs années d'expérience.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <CheckCircle2 className="text-blue-500 mt-1" size={20} />
              <div>
                <h4 className="font-bold text-slate-100">Certifications Reconnues</h4>
                <p className="text-sm text-slate-400 mt-1">Nos formations débouchent sur des attestations et certifications valorisées par les recruteurs.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <CheckCircle2 className="text-blue-500 mt-1" size={20} />
              <div>
                <h4 className="font-bold text-slate-100">Accompagnement Pro</h4>
                <p className="text-sm text-slate-400 mt-1">Aide à la création de CV, préparation aux entretiens et réseau de partenaires pour les stages.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <CheckCircle2 className="text-blue-500 mt-1" size={20} />
              <div>
                <h4 className="font-bold text-slate-100">Flexibilité</h4>
                <p className="text-sm text-slate-400 mt-1">Cours du jour, du soir et le week-end pour s'adapter à votre emploi du temps.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CheckCircle2 = ({ className, size }: { className?: string, size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);
