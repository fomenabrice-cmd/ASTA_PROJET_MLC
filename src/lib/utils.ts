import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatPrice = (value: number, lang: string = 'fr') => {
  if (lang === 'fr') {
    return new Intl.NumberFormat('fr-CM', {
      style: 'currency',
      currency: 'XAF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value).replace('XAF', 'FCFA').trim();
  }
  
  // Taux de conversion approximatif pour l'exemple : 1 USD = 600 FCFA
  const usdValue = value / 600;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(usdValue);
};

export const formatFCFA = (value: number) => formatPrice(value, 'fr');
