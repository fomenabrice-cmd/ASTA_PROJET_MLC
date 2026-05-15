import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface LegalViewProps {
  onBack: () => void;
}

export const LegalView: React.FC<LegalViewProps> = ({ onBack }) => {
  return (
    <div className="pt-32 pb-24 px-6 md:px-12 max-w-4xl mx-auto min-h-screen">
      <button 
        onClick={onBack}
        className="mb-8 flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft size={16} /> Retour à l'accueil
      </button>

      <div className="space-y-8 bg-white p-8 md:p-12 rounded-3xl border border-slate-200 shadow-sm">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Mentions Légales</h1>
        
        <div className="prose prose-slate max-w-none prose-headings:font-black prose-a:text-blue-600">
          <p className="text-sm text-slate-500 font-medium">Dernière mise à jour : Mai 2026</p>

          <h2 className="text-xl mt-8 mb-4">1. Éditeur du Site</h2>
          <p>
            Le site ASTA Academy (le « Site ») est édité par <strong>ASTA ArchiSoft Training Academy</strong>, centre de formation professionnelle enregistré au Cameroun.<br />
            <strong>Siège social :</strong> Nkoabang, Yaoundé (Immeuble face émergence Bar), Cameroun.<br />
            <strong>Téléphone :</strong> +237 6 99 99 99 99<br />
            <strong>Email :</strong> contact@asta-academy.com
          </p>

          <h2 className="text-xl mt-8 mb-4">2. Hébergement</h2>
          <p>
            Ce site est hébergé par Vercel Inc.<br />
            <strong>Adresse :</strong> 340 S Lemon Ave #4133 Walnut, CA 91789, USA.<br />
            La base de données et l'authentification sont gérées via Supabase.
          </p>

          <h2 className="text-xl mt-8 mb-4">3. Propriété Intellectuelle</h2>
          <p>
            L'ensemble des éléments graphiques, textuels, photographiques, ainsi que le code source du Site, sont la propriété exclusive d'ASTA ArchiSoft Training Academy ou de ses partenaires. 
            Toute reproduction, représentation, modification, publication, transmission, ou dénaturation, totale ou partielle du Site ou de son contenu, par quelque procédé que ce soit, et sur quelque support que ce soit est interdite.
          </p>

          <h2 className="text-xl mt-8 mb-4">4. Protection des Données Personnelles (RGPD / Loi Camerounaise)</h2>
          <p>
            Les données personnelles collectées via nos formulaires d'inscription ou de contact sont strictement confidentielles. Elles sont destinées à un usage interne pour la gestion de votre scolarité, la facturation et la communication liée aux formations.
          </p>
          <ul>
            <li><strong>Finalité :</strong> Gestion des inscriptions, suivi pédagogique, édition des reçus/factures.</li>
            <li><strong>Conservation :</strong> Les données sont conservées pendant toute la durée de la formation, puis archivées à des fins légales (notamment comptables).</li>
            <li><strong>Droits :</strong> Conformément à la réglementation en vigueur, vous disposez d'un droit d'accès, de rectification et de suppression de vos données. Vous pouvez exercer ce droit en nous contactant par email.</li>
          </ul>

          <h2 className="text-xl mt-8 mb-4">5. Cookies</h2>
          <p>
            Le Site utilise des cookies essentiels uniquement pour maintenir votre session active (authentification Supabase) et pour mémoriser vos préférences (ex: langue de l'interface). Nous n'utilisons aucun cookie de tracking publicitaire à des fins commerciales sans votre consentement explicite.
          </p>

          <h2 className="text-xl mt-8 mb-4">6. Responsabilité</h2>
          <p>
            ASTA Academy s'efforce d'assurer l'exactitude des informations diffusées sur le Site. Toutefois, nous ne saurions être tenus responsables des erreurs ou omissions, ni des résultats qui pourraient être obtenus par l'usage de ces informations.
          </p>
        </div>
      </div>
    </div>
  );
};
