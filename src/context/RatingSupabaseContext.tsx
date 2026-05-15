import React, { createContext, useCallback, useContext, ReactNode } from 'react';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { createFeedbackRating, fetchFeedbackRatings } from '@/src/services/astaService';

export interface Rating {
  id: string;
  fromId: string;
  toId: string;
  type: 'to_student' | 'to_trainer';
  criteria: Record<string, number>;
  comment?: string;
  postedAt: string;
}

interface RatingContextType {
  ratings: Rating[];
  loading: boolean;
  error: string | null;
  addRating: (rating: Omit<Rating, 'id' | 'postedAt'> & { fromType: 'admin' | 'secretary' | 'trainer' | 'student' | 'personnel'; toType: 'trainer' | 'student' }) => Promise<void>;
  getAverageRating: (toId: string) => number;
  refresh: () => Promise<void>;
}

const RatingContext = createContext<RatingContextType | undefined>(undefined);

export const RatingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const loader = useCallback(async () => {
    const rows = await fetchFeedbackRatings();
    return rows.map((row) => ({
      id: row.id,
      fromId: row.fromEntityId,
      toId: row.toEntityId,
      type: row.ratingType,
      criteria: row.criteria,
      comment: row.comment,
      postedAt: row.postedAt,
    })) as Rating[];
  }, []);

  const { data, loading, error, refresh } = useAsyncData(loader);
  const ratings = data || [];

  const addRating: RatingContextType['addRating'] = async (newRating) => {
    await createFeedbackRating({
      fromEntityType: newRating.fromType,
      fromEntityId: newRating.fromId,
      toEntityType: newRating.toType,
      toEntityId: newRating.toId,
      ratingType: newRating.type,
      criteria: newRating.criteria,
      comment: newRating.comment,
    });
    await refresh();
  };

  const getAverageRating = (toId: string) => {
    const relevantRatings = ratings.filter((rating) => rating.toId === toId);
    if (relevantRatings.length === 0) {
      return 0;
    }

    const totalScore = relevantRatings.reduce((accumulator, rating) => {
      const values = Object.values(rating.criteria) as number[];
      if (values.length === 0) {
        return accumulator;
      }
      const averageCriteria = values.reduce((sum, value) => sum + value, 0) / values.length;
      return accumulator + averageCriteria;
    }, 0);

    return totalScore / relevantRatings.length;
  };

  return (
    <RatingContext.Provider value={{ ratings, loading, error, addRating, getAverageRating, refresh: async () => refresh().then(() => undefined) }}>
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
