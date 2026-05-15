import React, { createContext, ReactNode, useCallback, useContext, useMemo } from 'react';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import {
  deletePedagogySoftware,
  deleteTraining,
  fetchPedagogySoftwares,
  fetchTrainingSoftwareLinks,
  fetchTrainings,
  savePedagogySoftware,
  saveTraining,
  setTrainingSoftwareLink,
} from '@/src/services/astaService';

export interface Step {
  id: string;
  title: string;
}

export interface Software {
  id: string;
  name: string;
  description: string;
  language?: 'fr' | 'en';
  steps: Step[];
}

export interface TrainingPack {
  id: string;
  name: string;
  description: string;
  duration: string;
  schedule: string;
  days: string[];
  registrationFee: number;
  tuitionFee: number;
  softwareIds: string[];
  language?: 'fr' | 'en';
}

interface PedagogyContextType {
  packs: TrainingPack[];
  softwares: Software[];
  loading: boolean;
  error: string | null;
  createPack: (pack: Omit<TrainingPack, 'id'>) => Promise<TrainingPack>;
  updatePack: (packId: string, updates: Partial<Omit<TrainingPack, 'id'>>) => Promise<void>;
  setPackSoftwareIds: (packId: string, softwareIds: string[]) => Promise<void>;
  deletePack: (packId: string) => Promise<void>;
  toggleSoftwareInPack: (packId: string, softId: string) => Promise<void>;
  createSoftware: (software: Omit<Software, 'id' | 'steps'> & { steps: string[]; language?: 'fr' | 'en' }) => Promise<Software>;
  updateSoftware: (softwareId: string, updates: Omit<Software, 'id'>) => Promise<Software>;
  deleteSoftware: (softwareId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const PedagogyContext = createContext<PedagogyContextType | undefined>(undefined);

function parseDuration(value?: string) {
  const input = (value || '').toLowerCase();
  const durationValue = parseInt(input, 10) || 0;

  if (input.includes('week') || input.includes('sem')) {
    return { durationValue, durationUnit: 'weeks' as const };
  }

  if (input.includes('day') || input.includes('jour')) {
    return { durationValue, durationUnit: 'days' as const };
  }

  return { durationValue, durationUnit: 'months' as const };
}

function formatDuration(value?: number, unit?: 'days' | 'weeks' | 'months') {
  const durationValue = Number(value || 0);
  const durationUnit = unit || 'months';

  if (durationUnit === 'days') {
    return `${durationValue} jour${durationValue > 1 ? 's' : ''}`;
  }

  if (durationUnit === 'weeks') {
    return `${durationValue} semaine${durationValue > 1 ? 's' : ''}`;
  }

  return `${durationValue} mois`;
}

export const PedagogyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const trainingsState = useAsyncData(fetchTrainings);
  const softwaresState = useAsyncData(fetchPedagogySoftwares);
  const linksState = useAsyncData(fetchTrainingSoftwareLinks);

  const packSoftwareMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const link of linksState.data || []) {
      const current = map.get(link.training_id) || [];
      current.push(link.software_id);
      map.set(link.training_id, current);
    }
    return map;
  }, [linksState.data]);

  const packs = useMemo(
    () =>
      (trainingsState.data || []).map<TrainingPack>((training) => ({
        id: training.id,
        name: training.title,
        description: training.description || '',
        duration: formatDuration(training.durationValue, training.durationUnit),
        schedule: training.scheduleText || '',
        days: training.daysOfWeek || [],
        registrationFee: Number(training.registrationFee || 0),
        tuitionFee: Number(training.tuitionFee || 0),
        softwareIds: packSoftwareMap.get(training.id) || [],
        language: training.language,
      })),
    [packSoftwareMap, trainingsState.data]
  );

  const softwares = useMemo(
    () =>
      (softwaresState.data || []).map<Software>((software) => ({
        id: software.id,
        name: software.name,
        description: software.description || '',
        language: software.language,
        steps: (software.steps || []).map((step) => ({
          id: step.id,
          title: `${step.stepOrder}. ${step.title}`,
        })),
      })),
    [softwaresState.data]
  );

  const refresh = useCallback(async () => {
    await Promise.all([trainingsState.refresh(), softwaresState.refresh(), linksState.refresh()]);
  }, [linksState, softwaresState, trainingsState]);

  const createPack = useCallback(
    async (packInput: Omit<TrainingPack, 'id'>) => {
      const parsed = parseDuration(packInput.duration);
      const saved = await saveTraining({
        title: packInput.name,
        description: packInput.description || null,
        durationValue: parsed.durationValue,
        durationUnit: parsed.durationUnit,
        scheduleText: packInput.schedule,
        daysOfWeek: packInput.days,
        registrationFee: Number(packInput.registrationFee || 0),
        tuitionFee: Number(packInput.tuitionFee || 0),
        language: packInput.language,
      });
      if (packInput.softwareIds.length > 0) {
        await Promise.all(packInput.softwareIds.map((softwareId) => setTrainingSoftwareLink(saved.id, softwareId, true)));
        await linksState.refresh();
      }
      await trainingsState.refresh();

      return {
        id: saved.id,
        name: saved.title,
        description: saved.description || '',
        duration: formatDuration(saved.durationValue, saved.durationUnit),
        schedule: saved.scheduleText || '',
        days: saved.daysOfWeek || [],
        registrationFee: Number(saved.registrationFee || 0),
        tuitionFee: Number(saved.tuitionFee || 0),
        softwareIds: packInput.softwareIds,
        language: saved.language,
      };
    },
    [linksState, trainingsState]
  );

  const updatePack = useCallback(
    async (packId: string, updates: Partial<Omit<TrainingPack, 'id'>>) => {
      const current = packs.find((pack) => pack.id === packId);
      if (!current) {
        return;
      }

      const parsed = parseDuration(updates.duration || current.duration);
      await saveTraining({
        id: packId,
        title: updates.name || current.name,
        description: updates.description ?? current.description,
        durationValue: parsed.durationValue,
        durationUnit: parsed.durationUnit,
        scheduleText: updates.schedule ?? current.schedule,
        daysOfWeek: updates.days ?? current.days,
        registrationFee: Number(updates.registrationFee ?? current.registrationFee ?? 0),
        tuitionFee: Number(updates.tuitionFee ?? current.tuitionFee ?? 0),
        language: updates.language ?? current.language,
      });
      await trainingsState.refresh();
    },
    [packs, trainingsState]
  );

  const deletePack = useCallback(
    async (packId: string) => {
      await deleteTraining(packId);
      await Promise.all([trainingsState.refresh(), linksState.refresh()]);
    },
    [linksState, trainingsState]
  );

  const toggleSoftwareInPack = useCallback(
    async (packId: string, softId: string) => {
      const enabled = (packSoftwareMap.get(packId) || []).includes(softId);
      await setTrainingSoftwareLink(packId, softId, !enabled);
      await linksState.refresh();
    },
    [linksState, packSoftwareMap]
  );

  const setPackSoftwareIds = useCallback(
    async (packId: string, softwareIds: string[]) => {
      const current = new Set<string>(packSoftwareMap.get(packId) || []);
      const next = new Set<string>(softwareIds);
      const union = new Set<string>([...current, ...next]);

      await Promise.all(
        [...union].map((softwareId) => setTrainingSoftwareLink(packId, softwareId, next.has(softwareId)))
      );
      await linksState.refresh();
    },
    [linksState, packSoftwareMap]
  );

  const createSoftware = useCallback(
    async (softwareInput: Omit<Software, 'id' | 'steps'> & { steps: string[] }) => {
      const saved = await savePedagogySoftware({
        name: softwareInput.name,
        description: softwareInput.description,
        language: softwareInput.language,
        steps: softwareInput.steps,
      });
      await softwaresState.refresh();

      return {
        id: saved.id,
        name: saved.name,
        description: saved.description || '',
        language: saved.language,
        steps: saved.steps.map((step) => ({ id: step.id, title: `${step.stepOrder}. ${step.title}` })),
      };
    },
    [softwaresState]
  );

  const updateSoftware = useCallback(
    async (softwareId: string, updates: Omit<Software, 'id'>) => {
      const saved = await savePedagogySoftware({
        id: softwareId,
        name: updates.name,
        description: updates.description,
        language: updates.language,
        steps: updates.steps.map((step) => step.title.replace(/^\d+\.\s*/, '')),
      });
      await softwaresState.refresh();

      return {
        id: saved.id,
        name: saved.name,
        description: saved.description || '',
        language: saved.language,
        steps: saved.steps.map((step) => ({ id: step.id, title: `${step.stepOrder}. ${step.title}` })),
      };
    },
    [softwaresState]
  );

  const deleteSoftware = useCallback(
    async (softwareId: string) => {
      await deletePedagogySoftware(softwareId);
      await Promise.all([softwaresState.refresh(), linksState.refresh()]);
    },
    [linksState, softwaresState]
  );

  return (
    <PedagogyContext.Provider
      value={{
        packs,
        softwares,
        loading: trainingsState.loading || softwaresState.loading || linksState.loading,
        error: trainingsState.error || softwaresState.error || linksState.error,
        createPack,
        updatePack,
        setPackSoftwareIds,
        deletePack,
        toggleSoftwareInPack,
        createSoftware,
        updateSoftware,
        deleteSoftware,
        refresh,
      }}
    >
      {children}
    </PedagogyContext.Provider>
  );
};

export const usePedagogy = () => {
  const context = useContext(PedagogyContext);
  if (!context) {
    throw new Error('usePedagogy must be used within PedagogyProvider');
  }
  return context;
};
