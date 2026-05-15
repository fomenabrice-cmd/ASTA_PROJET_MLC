import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, MapPin, Phone, Mail, Clock } from 'lucide-react';

interface ContactViewProps {
  onBack: () => void;
}

export const ContactView: React.FC<ContactViewProps> = ({ onBack }) => {
  const { t } = useTranslation();

  return (
    <div className="pt-32 pb-24 px-6 md:px-12 max-w-5xl mx-auto min-h-screen">
      <button 
        onClick={onBack}
        className="mb-8 flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft size={16} /> Retour à l'accueil
      </button>

      <div className="text-center space-y-4 mb-12">
        <h1 className="text-4xl font-black text-slate-900 md:text-5xl tracking-tight">Contactez-<span className="text-blue-600">Nous</span></h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto font-medium">
          Une question sur nos formations ? Besoin d'un devis pour votre entreprise ? Notre équipe est à votre disposition.
        </p>
      </div>

      <div className="grid md:grid-cols-5 gap-8">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
              <MapPin size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Notre Adresse</h4>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Nkoabang, Yaoundé<br />
                (Immeuble face émergence Bar)<br />
                Cameroun
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
              <Phone size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Téléphone</h4>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                +237 6 99 99 99 99<br />
                +237 6 77 77 77 77
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
              <Mail size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Email</h4>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                contact@asta-academy.com<br />
                inscriptions@asta-academy.com
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
              <Clock size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Heures d'Ouverture</h4>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Lundi - Vendredi : 08h00 - 18h00<br />
                Samedi : 09h00 - 14h00
              </p>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 bg-white p-8 md:p-10 rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50">
          <h3 className="text-2xl font-black text-slate-900 mb-6">Envoyez-nous un message</h3>
          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); alert("Message envoyé ! (Simulation)"); }}>
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nom Complet</label>
                <input type="text" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" placeholder="Jean Dupont" required />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Email</label>
                <input type="email" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" placeholder="jean@exemple.com" required />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Sujet</label>
              <input type="text" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" placeholder="Demande d'information sur la formation Revit" required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Message</label>
              <textarea rows={5} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow resize-none" placeholder="Bonjour, je souhaiterais savoir..." required></textarea>
            </div>
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest py-4 rounded-xl transition-colors shadow-lg shadow-blue-600/30">
              Envoyer le message
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
