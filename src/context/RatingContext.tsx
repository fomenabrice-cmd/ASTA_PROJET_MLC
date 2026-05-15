import React, { createContext, useContext, ReactNode, useState } from 'react';

export interface Rating {
  id: string;
  fromId: string;
  toId: string;
  type: 'to_student' | 'to_trainer';
  criteria: Record<string, number>;
  comment?: string;
  postedAt: string;
  date?: string;
}

interface RatingContextType {
  ratings: Rating[];
  addRating: (rating: Omit<Rating, 'id' | 'postedAt' | 'date'>) => void;
  getAverageRating: (toId: string) => number;
}

const INITIAL_RATINGS: Rating[] = [
  {
    id: '1',
    fromId: 't1',
    toId: 'st1',
    type: 'to_student',
    criteria: { reactivity: 4, comprehension: 5 },
    comment: 'Très réactif et comprend vite les concepts complexes.',
    postedAt: '2026-03-28T14:10:00.000Z',
  },
  {
    id: '2',
    fromId: 'st1',
    toId: 't1',
    type: 'to_trainer',
    criteria: { quality: 5, clarity: 4, availability: 5 },
    comment: 'Explications très claires, toujours disponible pour les questions.',
    postedAt: '2026-03-29T09:35:00.000Z',
  },
];

const RatingContext = createContext<RatingContextType | undefined>(undefined);

export const RatingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [ratings, setRatings] = useState<Rating[]>(INITIAL_RATINGS);
  const normalizedRatings = ratings.map((rating) => {
    if (rating.postedAt) {
      return rating;
    }
    return {
      ...rating,
      postedAt: rating.date ? `${rating.date}T00:00:00.000Z` : new Date().toISOString(),
    };
  });

  const addRating = (newRating: Omit<Rating, 'id' | 'postedAt' | 'date'>) => {
    const rating: Rating = {
      ...newRating,
      id: Math.random().toString(36).slice(2, 11),
      postedAt: new Date().toISOString(),
    };
    setRatings((prev) => [...prev, rating]);
  };

  const getAverageRating = (toId: string) => {
    const relevantRatings = normalizedRatings.filter((rating) => rating.toId === toId);
    if (relevantRatings.length === 0) {
      return 0;
    }

    const totalScore = relevantRatings.reduce((accumulator, rating) => {
      const values = Object.values(rating.criteria) as number[];
      const averageCriteria = values.reduce((sum, value) => sum + value, 0) / values.length;
      return accumulator + averageCriteria;
    }, 0);

    return totalScore / relevantRatings.length;
  };

  return (
    <RatingContext.Provider value={{ ratings: normalizedRatings, addRating, getAverageRating }}>
      {children}
    </RatingContext.Provider>
  );
};

export const useRatings = () => {
  const context = useContext(RatingContext);
  if (!context) {
    throw new Error('useRatings must be used within RatingProvider');
  }
  return context;
};
