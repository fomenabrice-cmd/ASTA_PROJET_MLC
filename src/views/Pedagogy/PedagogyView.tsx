import React from 'react';
import { useTranslation } from 'react-i18next';
import { PedagogyBuilder } from './PedagogyBuilder';

export const PedagogyView: React.FC = () => {
  const { t } = useTranslation();
  
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">{t('pedagogy.title')}</h2>
          <p className="text-slate-500 font-medium">{t('pedagogy.subtitle')}</p>
        </div>
      </div>

      <PedagogyBuilder />
    </div>
  );
};
