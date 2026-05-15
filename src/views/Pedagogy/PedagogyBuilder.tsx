import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Monitor, Layers, Library, Calendar, Settings2, ArrowRight, X, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';
import { usePedagogy } from '@/src/context/PedagogyContext';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { fetchSessions } from '@/src/services/astaService';

export const PedagogyBuilder: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    packs,
    softwares,
    loading,
    error,
    createPack,
    updatePack,
    setPackSoftwareIds,
    deletePack,
    toggleSoftwareInPack,
    createSoftware,
    updateSoftware,
    deleteSoftware,
  } = usePedagogy();

  const sessionsState = useAsyncData(fetchSessions);

  const [activeTab, setActiveTab] = useState<'packs' | 'library'>('packs');
  const [packPanelTab, setPackPanelTab] = useState<'details' | 'history'>('details');
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [selectedSoftId, setSelectedSoftId] = useState<string>('');

  const [isAddPackModalOpen, setIsAddPackModalOpen] = useState(false);
  const [isAddSoftModalOpen, setIsAddSoftModalOpen] = useState(false);
  const [isBulkStepsDialogOpen, setIsBulkStepsDialogOpen] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [editingSoftwareId, setEditingSoftwareId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [newPack, setNewPack] = useState({
    name: '',
    description: '',
    duration: '',
    days: [] as string[],
    registrationFee: 15000,
    tuitionFee: 0,
    softwareIds: [] as string[],
    language: 'fr' as 'fr' | 'en',
  });
  const [newSoft, setNewSoft] = useState({ name: '', description: '', language: 'fr' as 'fr' | 'en', steps: [''] });
  const [bulkStepsText, setBulkStepsText] = useState('');

  useEffect(() => {
    if (!selectedPackId && packs.length > 0) {
      setSelectedPackId(packs[0].id);
    }
  }, [packs, selectedPackId]);

  useEffect(() => {
    if (!selectedSoftId && softwares.length > 0) {
      setSelectedSoftId(softwares[0].id);
    }
  }, [selectedSoftId, softwares]);

  const filteredPacks = useMemo(() => packs.filter(p => !p.language || p.language === i18n.language), [packs, i18n.language]);
  const filteredSoftwares = useMemo(() => softwares.filter(s => !s.language || s.language === i18n.language), [softwares, i18n.language]);

  const selectedPack = useMemo(() => filteredPacks.find((pack) => pack.id === selectedPackId) || filteredPacks[0], [filteredPacks, selectedPackId]);
  const selectedSoftware = useMemo(() => filteredSoftwares.find((software) => software.id === selectedSoftId) || filteredSoftwares[0], [selectedSoftId, filteredSoftwares]);

  const sessionHistory = useMemo(() => {
    if (!selectedPack) {
      return [];
    }
    return (sessionsState.data || [])
      .filter((session) => session.trainingId === selectedPack.id)
      .sort((left, right) => new Date(right.createdAt || right.startDate).getTime() - new Date(left.createdAt || left.startDate).getTime());
  }, [selectedPack, sessionsState.data]);

  const selectedPackSoftwares = useMemo(
    () => filteredSoftwares.filter((software) => selectedPack?.softwareIds.includes(software.id)),
    [selectedPack, filteredSoftwares]
  );

  const formatDate = (date?: string) => {
    if (!date) return '-';
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return '-';
    return parsed.toLocaleDateString(i18n.language);
  };

  const closePackModal = () => {
    setIsAddPackModalOpen(false);
    setEditingPackId(null);
    setNewPack({ name: '', description: '', duration: '', days: [], registrationFee: 15000, tuitionFee: 0, softwareIds: [], language: i18n.language as 'fr' | 'en' });
  };

  const closeSoftwareModal = () => {
    setIsAddSoftModalOpen(false);
    setIsBulkStepsDialogOpen(false);
    setEditingSoftwareId(null);
    setNewSoft({ name: '', description: '', language: i18n.language as 'fr' | 'en', steps: [''] });
    setBulkStepsText('');
  };

  const openCreatePackModal = () => {
    setEditingPackId(null);
    setNewPack({ name: '', description: '', duration: '', days: [], registrationFee: 15000, tuitionFee: 0, softwareIds: [], language: i18n.language as 'fr' | 'en' });
    setIsAddPackModalOpen(true);
  };

  const openEditPackModal = () => {
    if (!selectedPack) {
      return;
    }
    setEditingPackId(selectedPack.id);
    setNewPack({
      name: selectedPack.name,
      description: selectedPack.description || '',
      duration: selectedPack.duration,
      days: selectedPack.days,
      registrationFee: selectedPack.registrationFee || 15000,
      tuitionFee: selectedPack.tuitionFee || 0,
      softwareIds: selectedPack.softwareIds,
      language: selectedPack.language || 'fr',
    });
    setIsAddPackModalOpen(true);
  };

  const openCreateSoftwareModal = () => {
    setEditingSoftwareId(null);
    setNewSoft({ name: '', description: '', language: i18n.language as 'fr' | 'en', steps: [''] });
    setIsAddSoftModalOpen(true);
  };

  const openEditSoftwareModal = () => {
    if (!selectedSoftware) {
      return;
    }
    setEditingSoftwareId(selectedSoftware.id);
    setNewSoft({
      name: selectedSoftware.name,
      description: selectedSoftware.description,
      language: selectedSoftware.language || 'fr',
      steps: selectedSoftware.steps.map((step) => step.title.replace(/^\d+\.\s*/, '')),
    });
    setIsAddSoftModalOpen(true);
  };

  const createOrUpdatePackHandler = async () => {
    if (!newPack.name || !newPack.description || !newPack.duration) {
      return;
    }

    setPending(true);
    setActionError(null);

    try {
      if (editingPackId) {
        await updatePack(editingPackId, newPack);
        await setPackSoftwareIds(editingPackId, newPack.softwareIds);
        setSelectedPackId(editingPackId);
      } else {
        const created = await createPack(newPack);
        setSelectedPackId(created.id);
      }
      closePackModal();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('pedagogy.errors.pack_save_failed'));
    } finally {
      setPending(false);
    }
  };

  const createOrUpdateSoftwareHandler = async () => {
    if (!newSoft.name) {
      return;
    }

    setPending(true);
    setActionError(null);

    try {
      if (editingSoftwareId) {
        const saved = await updateSoftware(editingSoftwareId, {
          name: newSoft.name,
          description: newSoft.description,
          language: newSoft.language,
          steps: newSoft.steps.filter((step) => step.trim() !== '').map((step, index) => ({ id: `draft-${index}`, title: step })),
        });
        setSelectedSoftId(saved.id);
      } else {
        const saved = await createSoftware(newSoft);
        setSelectedSoftId(saved.id);
      }
      closeSoftwareModal();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('pedagogy.errors.software_save_failed'));
    } finally {
      setPending(false);
    }
  };

  const addStepToNewSoft = () => setNewSoft((prev) => ({ ...prev, steps: [...prev.steps, ''] }));

  const parseBulkSteps = (input: string) => {
    const normalized = input.replace(/\r/g, '').trim();
    if (!normalized) {
      return [];
    }

    const splitByLines = normalized
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const candidates =
      splitByLines.length === 1 && splitByLines[0].includes(';')
        ? splitByLines[0]
            .split(';')
            .map((item) => item.trim())
            .filter(Boolean)
        : splitByLines;

    return candidates
      .map((line) => line.replace(/^(\d+\s*[\.\)\-:]?\s+|[-*â€¢]\s+)/, '').trim())
      .filter(Boolean);
  };

  const openBulkStepsDialog = () => {
    const joined = newSoft.steps.map((step, index) => `${index + 1}. ${step}`).join('\n');
    setBulkStepsText(joined.trim());
    setIsBulkStepsDialogOpen(true);
  };

  const applyBulkSteps = () => {
    const parsed = parseBulkSteps(bulkStepsText);
    setNewSoft((prev) => ({
      ...prev,
      steps: parsed.length > 0 ? parsed : [''],
    }));
    setIsBulkStepsDialogOpen(false);
  };

  const updateStepInNewSoft = (index: number, value: string) => {
    const steps = [...newSoft.steps];
    steps[index] = value;
    setNewSoft((prev) => ({ ...prev, steps }));
  };

  const removeStepFromNewSoft = (index: number) => {
    setNewSoft((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, stepIndex) => stepIndex !== index),
    }));
  };

  const deleteSelectedPack = async () => {
    if (!selectedPack) {
      return;
    }

    const confirmed = window.confirm(t('pedagogy.modals.pack.confirm_delete', { name: selectedPack.name }));
    if (!confirmed) {
      return;
    }

    setPending(true);
    setActionError(null);

    try {
      await deletePack(selectedPack.id);
      setSelectedPackId('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('pedagogy.errors.pack_delete_failed'));
    } finally {
      setPending(false);
    }
  };

  const deleteSelectedSoftware = async () => {
    if (!selectedSoftware) {
      return;
    }

    const confirmed = window.confirm(t('pedagogy.modals.software.confirm_delete', { name: selectedSoftware.name }));
    if (!confirmed) {
      return;
    }

    setPending(true);
    setActionError(null);

    try {
      await deleteSoftware(selectedSoftware.id);
      setSelectedSoftId('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('pedagogy.errors.software_delete_failed'));
    } finally {
      setPending(false);
    }
  };

  const toggleSoftwareInModal = (softwareId: string) => {
    setNewPack((prev) => {
      const exists = prev.softwareIds.includes(softwareId);
      return {
        ...prev,
        softwareIds: exists ? prev.softwareIds.filter((id) => id !== softwareId) : [...prev.softwareIds, softwareId],
      };
    });
  };

  return (
    <div className="flex min-h-[calc(100vh-12rem)] flex-col gap-8 bg-[#f8fafc]">
      {error || actionError || sessionsState.error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || actionError || sessionsState.error}
        </div>
      ) : null}

      <div className="flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
        <button
          onClick={() => setActiveTab('packs')}
          className={cn('flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold transition-all', activeTab === 'packs' ? 'bg-[#1e40af] text-white shadow-md' : 'text-slate-500 hover:bg-slate-50')}
        >
          <Layers size={18} />
          {t('pedagogy.tabs.packs')}
        </button>
        <button
          onClick={() => setActiveTab('library')}
          className={cn('flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold transition-all', activeTab === 'library' ? 'bg-[#1e40af] text-white shadow-md' : 'text-slate-500 hover:bg-slate-50')}
        >
          <Library size={18} />
          {t('pedagogy.tabs.library')}
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm font-medium text-slate-500">{t('pedagogy.loading')}</div>
      ) : null}

      <div className="flex flex-1 flex-col gap-8 lg:flex-row">
        {activeTab === 'packs' ? (
          <>
            <div className="w-full space-y-4 lg:w-80">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{t('pedagogy.sidebar.packs_title')}</h3>
                <Button variant="ghost" size="icon" onClick={openCreatePackModal}>
                  <Plus size={20} />
                </Button>
              </div>
              <div className="space-y-3">
                {packs.map((pack) => (
                  <button
                    key={pack.id}
                    onClick={() => {
                      setSelectedPackId(pack.id);
                      setPackPanelTab('details');
                    }}
                    className={cn('relative w-full rounded-xl border p-4 text-left transition-all', selectedPackId === pack.id ? 'border-[#1e40af] bg-[#1e40af] text-white shadow-lg' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300')}
                  >
                    <p className="mb-1 text-sm font-bold">{pack.name}</p>
                    <div className="flex gap-2 text-[10px] font-bold uppercase opacity-80">
                      <span>{pack.duration}</span>
                      <span>â€¢</span>
                      <span>{pack.softwareIds.length} {t('pedagogy.sidebar.software_count')}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-8">
              {selectedPack ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                  <div className="mb-6 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#1e40af]">{selectedPack.duration}</span>
                      </div>
                      <h2 className="text-3xl font-black tracking-tight text-slate-900">{selectedPack.name}</h2>
                      <p className="max-w-3xl text-sm font-medium text-slate-500">
                        {selectedPack.description || t('pedagogy.details.no_description')}
                      </p>
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
                        <Calendar size={16} className="text-[#1e40af]" />
                        <span>{selectedPack.days.join(', ') || t('pedagogy.details.no_days')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" className="text-xs font-bold uppercase tracking-widest" onClick={openEditPackModal}>
                        {t('pedagogy.actions.edit_pack')}
                      </Button>
                      <Button variant="outline" className="text-xs font-bold uppercase tracking-widest text-red-600" onClick={deleteSelectedPack}>
                        <Trash2 size={14} className="mr-2" /> {t('pedagogy.actions.delete')}
                      </Button>
                    </div>
                  </div>

                  <div className="mb-8 flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      onClick={() => setPackPanelTab('details')}
                      className={cn('rounded-xl px-4 py-2 text-sm font-bold transition-all', packPanelTab === 'details' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500')}
                    >
                      {t('pedagogy.details.tab_details')}
                    </button>
                    <button
                      onClick={() => setPackPanelTab('history')}
                      className={cn('rounded-xl px-4 py-2 text-sm font-bold transition-all', packPanelTab === 'history' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500')}
                    >
                      {t('pedagogy.details.tab_history')}
                    </button>
                  </div>

                  {packPanelTab === 'details' ? (
                    <div className="space-y-8">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.stats.software_count')}</p>
                          <p className="mt-2 text-3xl font-black text-slate-900">{selectedPackSoftwares.length}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.stats.duration')}</p>
                          <p className="mt-2 text-lg font-black text-slate-900">{selectedPack.duration}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.stats.reg_fee')}</p>
                          <p className="mt-2 text-lg font-black text-slate-900">{(selectedPack.registrationFee || 0).toLocaleString()} FCFA</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.stats.tuition_fee')}</p>
                          <p className="mt-2 text-lg font-black text-slate-900">{(selectedPack.tuitionFee || 0).toLocaleString()} FCFA</p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-8">
                        <h4 className="mb-6 text-sm font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.details.software_included')}</h4>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {filteredSoftwares.map((software) => {
                            const isIncluded = selectedPack.softwareIds.includes(software.id);
                            return (
                              <button
                                key={software.id}
                                type="button"
                                disabled
                                title={t('pedagogy.details.software_lock_hint')}
                                className={cn(
                                  'flex items-center justify-between rounded-xl border p-4 text-left transition-all',
                                  isIncluded
                                    ? 'border-[#1e40af] bg-blue-50 text-[#1e40af]'
                                    : 'border-slate-200 bg-white text-slate-400',
                                  'cursor-not-allowed'
                                )}
                              >
                                <div className="flex items-center gap-3">
                                  <Monitor size={20} />
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-bold">{software.name}</p>
                                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[8px] font-black uppercase text-slate-500">
                                        {software.language || 'fr'}
                                      </span>
                                    </div>
                                    <p className="text-[10px] opacity-70">{software.steps.length} {t('pedagogy.details.steps_count')}</p>
                                  </div>
                                </div>
                                <span className={cn('rounded-full border px-2 py-1 text-[10px] font-black uppercase', isIncluded ? 'border-[#1e40af] bg-[#1e40af] text-white' : 'border-slate-200 text-slate-400')}>
                                  {isIncluded ? t('pedagogy.details.included') : t('pedagogy.actions.add')}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-3 text-xs text-slate-500">
                          {t('pedagogy.details.software_edit_notice')}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="overflow-x-auto rounded-2xl border border-slate-200">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50">
                              <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.table.session')}</th>
                              <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.table.created_at')}</th>
                              <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.table.start_date')}</th>
                              <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.table.end_date')}</th>
                              <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.table.capacity')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {sessionHistory.map((session) => (
                              <tr key={session.id}>
                                <td className="px-6 py-4 text-sm font-bold text-slate-900">{session.name}</td>
                                <td className="px-6 py-4 text-sm text-slate-600">{formatDate(session.createdAt || session.startDate)}</td>
                                <td className="px-6 py-4 text-sm text-slate-600">{formatDate(session.startDate)}</td>
                                <td className="px-6 py-4 text-sm text-slate-600">{formatDate(session.endDate)}</td>
                                <td className="px-6 py-4 text-sm font-semibold text-slate-700">{session.maxStudents}</td>
                              </tr>
                            ))}
                            {sessionHistory.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-6 py-16 text-center text-sm font-medium text-slate-500">
                                  {t('pedagogy.details.no_sessions')}
                                </td>
                              </tr>
                            ) : null}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">{t('pedagogy.details.no_packs')}</div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="w-full space-y-4 lg:w-80">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{t('pedagogy.sidebar.library_title')}</h3>
                <Button variant="ghost" size="icon" onClick={openCreateSoftwareModal}>
                  <Plus size={20} />
                </Button>
              </div>
              <div className="space-y-3">
                {filteredSoftwares.map((software) => (
                  <button
                    key={software.id}
                    onClick={() => setSelectedSoftId(software.id)}
                    className={cn('w-full rounded-xl border p-4 text-left transition-all', selectedSoftId === software.id ? 'border-[#1e40af] bg-[#1e40af] text-white shadow-lg' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300')}
                  >
                    <div className="flex items-start justify-between">
                      <p className="mb-1 text-sm font-bold">{software.name}</p>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-500">
                        {software.language || 'fr'}
                      </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase opacity-80">{software.steps.length} {t('pedagogy.details.steps_count')}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-8">
              {selectedSoftware ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                  <div className="mb-8 flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#1e40af]">
                        <Monitor size={32} />
                      </div>
                      <h2 className="text-3xl font-black tracking-tight text-slate-900">{selectedSoftware.name}</h2>
                      <p className="max-w-xl text-slate-500">{selectedSoftware.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" className="text-xs font-bold uppercase tracking-widest" onClick={openEditSoftwareModal}>
                        {t('pedagogy.actions.edit_software')}
                      </Button>
                      <Button variant="outline" className="text-xs font-bold uppercase tracking-widest text-red-600" onClick={deleteSelectedSoftware}>
                        <Trash2 size={14} className="mr-2" /> {t('pedagogy.actions.delete')}
                      </Button>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-8">
                    <div className="mb-6 flex items-center justify-between">
                      <h4 className="text-sm font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.details.program')}</h4>
                      <span className="rounded bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">{selectedSoftware.steps.length} {t('pedagogy.details.steps_label')}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {selectedSoftware.steps.map((step, index) => (
                        <div key={step.id} className="group flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 transition-all hover:border-blue-200">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-400">{index + 1}</div>
                          <span className="text-sm font-semibold text-slate-700">{step.title.replace(/^\d+\.\s*/, '')}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-8 flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50/50 p-6">
                      <div className="flex items-center gap-4">
                        <div className="rounded-xl bg-white p-3 text-[#1e40af] shadow-sm">
                          <Settings2 size={24} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1e40af]">{t('pedagogy.details.tracking_title')}</p>
                          <p className="text-xs text-slate-500">{t('pedagogy.details.tracking_subtitle')}</p>
                        </div>
                      </div>
                      <Button variant="ghost" className="text-xs font-bold uppercase text-[#1e40af] hover:bg-blue-100">
                        {t('pedagogy.actions.view_tracking')} <ArrowRight size={14} className="ml-2" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">{t('pedagogy.details.no_softwares')}</div>
              )}
            </div>
          </>
        )}
      </div>

      <AnimatePresence>
        {isAddPackModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#1e40af] p-8 text-white">
                <div>
                  <h3 className="text-2xl font-black">{editingPackId ? t('pedagogy.modals.pack.title_edit') : t('pedagogy.modals.pack.title_new')}</h3>
                  <p className="text-sm opacity-80">{editingPackId ? t('pedagogy.modals.pack.subtitle_edit') : t('pedagogy.modals.pack.subtitle_new')}</p>
                </div>
                <button onClick={closePackModal} className="rounded-full p-2 transition-colors hover:bg-white/10">
                  <X size={24} />
                </button>
              </div>
              <div className="space-y-6 p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.pack.label_name')}</label>
                  <input type="text" value={newPack.name} onChange={(event) => setNewPack({ ...newPack, name: event.target.value })} placeholder={t('pedagogy.modals.pack.placeholder_name')} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.pack.label_description')}</label>
                  <textarea
                    value={newPack.description}
                    onChange={(event) => setNewPack({ ...newPack, description: event.target.value })}
                    placeholder={t('pedagogy.modals.pack.placeholder_description')}
                    className="h-24 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.modals.pack.language_label')}</label>
                  <div className="flex gap-2">
                    {(['fr', 'en'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setNewPack({ ...newPack, language: lang })}
                        className={cn(
                          'flex-1 rounded-xl border py-3 text-xs font-bold transition-all',
                          newPack.language === lang
                            ? 'border-[#1e40af] bg-blue-50 text-[#1e40af] shadow-sm'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                        )}
                      >
                        {t(`pedagogy.modals.pack.language_${lang}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.stats.duration')}</label>
                    <input type="text" value={newPack.duration} onChange={(event) => setNewPack({ ...newPack, duration: event.target.value })} placeholder={t('pedagogy.modals.pack.placeholder_duration')} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.stats.reg_fee')} (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={newPack.registrationFee}
                      onChange={(event) => setNewPack({ ...newPack, registrationFee: Math.max(0, Number(event.target.value || 0)) })}
                      placeholder="ex: 15000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.stats.tuition_fee')} (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={newPack.tuitionFee}
                      onChange={(event) => setNewPack({ ...newPack, tuitionFee: Math.max(0, Number(event.target.value || 0)) })}
                      placeholder="ex: 300000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.pack.label_software')}</label>
                  <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {softwares.length === 0 ? (
                      <p className="text-xs text-slate-500">{t('pedagogy.modals.pack.no_software_available')}</p>
                    ) : (
                      softwares.map((software) => {
                        const selected = newPack.softwareIds.includes(software.id);
                        return (
                          <button
                            key={software.id}
                            type="button"
                            onClick={() => toggleSoftwareInModal(software.id)}
                            className={cn(
                              'flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-all',
                              selected
                                ? 'border-[#1e40af] bg-blue-50 text-[#1e40af]'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'
                            )}
                          >
                            <span className="font-semibold">{software.name}</span>
                            <span className="text-[10px] font-black uppercase tracking-widest">
                              {selected ? t('pedagogy.modals.pack.software_selected') : t('pedagogy.modals.pack.software_choose')}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-4 bg-slate-50 p-8">
                <Button variant="outline" className="flex-1 py-6" onClick={closePackModal}>{t('pedagogy.actions.cancel')}</Button>
                <Button className="flex-1 bg-[#1e40af] py-6 hover:bg-blue-900" onClick={() => void createOrUpdatePackHandler()} disabled={pending}>
                  {editingPackId ? t('pedagogy.actions.save') : t('pedagogy.actions.create_pack')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {isAddSoftModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#1e40af] p-8 text-white">
                <div>
                  <h3 className="text-2xl font-black">{editingSoftwareId ? t('pedagogy.modals.software.title_edit') : t('pedagogy.modals.software.title_new')}</h3>
                  <p className="text-sm opacity-80">{t('pedagogy.modals.software.subtitle')}</p>
                </div>
                <button onClick={closeSoftwareModal} className="rounded-full p-2 transition-colors hover:bg-white/10">
                  <X size={24} />
                </button>
              </div>
              <div className="max-h-[60vh] space-y-6 overflow-y-auto p-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.software.label_name')}</label>
                  <input type="text" value={newSoft.name} onChange={(event) => setNewSoft({ ...newSoft, name: event.target.value })} placeholder={t('pedagogy.modals.software.placeholder_name')} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('pedagogy.modals.software.language_label')}</label>
                  <div className="flex gap-2">
                    {(['fr', 'en'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setNewSoft({ ...newSoft, language: lang })}
                        className={cn(
                          'flex-1 rounded-xl border py-3 text-xs font-bold transition-all',
                          newSoft.language === lang
                            ? 'border-[#1e40af] bg-blue-50 text-[#1e40af] shadow-sm'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                        )}
                      >
                        {t(`pedagogy.modals.pack.language_${lang}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.software.label_description')}</label>
                  <textarea value={newSoft.description} onChange={(event) => setNewSoft({ ...newSoft, description: event.target.value })} placeholder={t('pedagogy.modals.software.placeholder_description')} className="h-24 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('pedagogy.modals.software.label_program')}</label>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={openBulkStepsDialog} className="text-[10px] font-bold uppercase">
                        {t('pedagogy.actions.bulk_paste')}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={addStepToNewSoft} className="text-[10px] font-bold uppercase text-[#1e40af]">
                        <Plus size={14} className="mr-1" /> {t('pedagogy.actions.add_line')}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {newSoft.steps.map((step, index) => (
                      <div key={index} className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-400">{index + 1}</div>
                        <input type="text" value={step} onChange={(event) => updateStepInNewSoft(index, event.target.value)} placeholder={`${t('pedagogy.modals.software.step')} ${index + 1}...`} className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                        {newSoft.steps.length > 1 ? (
                          <Button type="button" variant="outline" size="icon" onClick={() => removeStepFromNewSoft(index)}>
                            <Trash2 size={14} />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-4 bg-slate-50 p-8">
                <Button variant="outline" className="flex-1 py-6" onClick={closeSoftwareModal}>{t('pedagogy.actions.cancel')}</Button>
                <Button className="flex-1 bg-[#1e40af] py-6 hover:bg-blue-900" onClick={() => void createOrUpdateSoftwareHandler()} disabled={pending}>
                  {editingSoftwareId ? t('pedagogy.actions.save') : t('pedagogy.actions.save_software')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {isBulkStepsDialogOpen ? (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="border-b border-slate-100 bg-[#1e40af] px-6 py-4 text-white">
                <h3 className="text-xl font-black">{t('pedagogy.modals.bulk.title')}</h3>
                <p className="text-sm opacity-80">{t('pedagogy.modals.bulk.subtitle')}</p>
              </div>
              <div className="space-y-3 p-6">
                <textarea
                  value={bulkStepsText}
                  onChange={(event) => setBulkStepsText(event.target.value)}
                  placeholder={'1. Introduction\n2. Notions avancees\n3. Atelier pratique'}
                  className="h-72 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm transition-all focus:border-[#1e40af] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="text-xs text-slate-500">{t('pedagogy.modals.bulk.format_notice')}</p>
              </div>
              <div className="flex gap-3 bg-slate-50 px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setIsBulkStepsDialogOpen(false)}>
                  {t('pedagogy.actions.cancel')}
                </Button>
                <Button type="button" className="flex-1 bg-[#1e40af] hover:bg-blue-900" onClick={applyBulkSteps}>
                  {t('pedagogy.actions.load_program')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
