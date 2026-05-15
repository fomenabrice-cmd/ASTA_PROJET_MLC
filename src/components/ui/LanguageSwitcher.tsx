import React from 'react';
import { useTranslation } from 'react-i18next';

interface LanguageSwitcherProps {
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className }) => {
  const { i18n } = useTranslation();

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        onClick={() => i18n.changeLanguage('fr')}
        className={`px-2 py-1 text-[10px] font-black rounded-lg transition-all ${
          i18n.language === 'fr' 
            ? 'bg-[#1e40af] text-white shadow-lg shadow-blue-900/20' 
            : 'text-slate-500 hover:bg-slate-100'
        }`}
      >
        FR
      </button>
      <button
        onClick={() => i18n.changeLanguage('en')}
        className={`px-2 py-1 text-[10px] font-black rounded-lg transition-all ${
          i18n.language === 'en' 
            ? 'bg-[#1e40af] text-white shadow-lg shadow-blue-900/20' 
            : 'text-slate-500 hover:bg-slate-100'
        }`}
      >
        EN
      </button>
    </div>
  );
};
