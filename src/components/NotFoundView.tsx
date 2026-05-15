import React from 'react';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from './ui/Button';

interface NotFoundViewProps {
  onBack: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ onBack }) => {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <SearchX size={48} />
      </div>
      <h1 className="mb-2 text-4xl font-black tracking-tight text-slate-900">Page Introuvable</h1>
      <p className="mb-8 max-w-md text-lg font-medium text-slate-500">
        Désolé, la page que vous recherchez n'existe pas ou a été déplacée.
      </p>
      <Button
        onClick={onBack}
        className="flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3 font-black uppercase tracking-widest text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all hover:scale-105"
      >
        <ArrowLeft size={18} /> Retour à l'accueil
      </Button>
    </div>
  );
};
