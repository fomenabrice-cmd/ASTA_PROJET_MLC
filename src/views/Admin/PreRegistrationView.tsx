import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  Phone,
  RefreshCw,
  Search,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { usePreRegistration, PreRegistration } from '@/src/context/PreRegistrationContext';
import { cn } from '@/src/lib/utils';

export const PreRegistrationView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    pendingApplications,
    historicalApplications,
    acceptApplication,
    rejectApplication,
    loading,
    error: contextError,
    refresh,
  } = usePreRegistration();
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [selectedApp, setSelectedApp] = useState<PreRegistration | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepted' | 'rejected'>('all');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const sessions = Array.from(new Set(historicalApplications.map((app) => app.session).filter(Boolean)));
  const programs = Array.from(new Set(historicalApplications.map((app) => app.pack).filter(Boolean)));

  const filteredHistory = useMemo(() => {
    return historicalApplications.filter((app) => {
      const matchesSearch = [app.fullName, app.phone, app.email].some((value) =>
        String(value || '').toLowerCase().includes(search.toLowerCase())
      );
      const matchesStatus = statusFilter === 'all' || app.status === statusFilter;
      const matchesSession = sessionFilter === 'all' || app.session === sessionFilter;
      const matchesProgram = programFilter === 'all' || app.pack === programFilter;
      const matchesPeriod = !periodFilter || (app.processedAt || '').slice(0, 10) === periodFilter;
      return matchesSearch && matchesStatus && matchesSession && matchesProgram && matchesPeriod;
    });
  }, [historicalApplications, periodFilter, programFilter, search, sessionFilter, statusFilter]);

  const handleAccept = async (application: PreRegistration) => {
    setActionError(null);
    setActionLoadingId(application.id);
    try {
      await acceptApplication(application.id, 'Administration ASTA');
      setSelectedApp(null);
      setActiveTab('history');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('preregistration.errors.accept_failed', { defaultValue: "Impossible d'accepter cette pré-inscription." }));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (application: PreRegistration) => {
    setActionError(null);
    setActionLoadingId(application.id);
    try {
      await rejectApplication(application.id, 'Administration ASTA', rejectionReason);
      setRejectionReason('');
      setShowRejectBox(false);
      setSelectedApp(null);
      setActiveTab('history');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('preregistration.errors.reject_failed', { defaultValue: "Impossible de rejeter cette pré-inscription." }));
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatDateTime = (value: string) =>
    new Date(value).toLocaleString(i18n.language, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const getStatusLabel = (status: PreRegistration['status']) => {
    if (status === 'pending') return t('preregistration.statuses.pending', { defaultValue: 'En attente' });
    if (status === 'accepted') return t('preregistration.statuses.accepted', { defaultValue: 'Acceptée' });
    return t('preregistration.statuses.rejected', { defaultValue: 'Rejetée' });
  };

  const currentList = activeTab === 'pending' ? pendingApplications : filteredHistory;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900">
            <UserPlus className="text-[#1e40af]" size={32} />
            {t('preregistration.title', { defaultValue: 'Pré-inscription' })}
          </h1>
          <p className="mt-1 font-medium text-slate-500">
            {t('preregistration.subtitle', { defaultValue: "Suivi des demandes entrantes, traitement et création automatique d'élèves." })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw size={14} className={cn(loading && "animate-spin text-blue-500")} />
            {loading ? t('common.loading', { defaultValue: 'Chargement...' }) : t('common.refresh', { defaultValue: 'Actualiser' })}
          </Button>
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-5 py-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">
              {t('preregistration.pending_count', { defaultValue: 'Demandes en attente' })}
            </p>
            <p className="mt-1 text-2xl font-black text-amber-900">{pendingApplications.length}</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setActiveTab('pending')} className={tabClass(activeTab === 'pending')}>
              {t('preregistration.tabs.pending', {
                count: pendingApplications.length,
                defaultValue: `En attente (${pendingApplications.length})`,
              })}
            </button>
            <button onClick={() => setActiveTab('history')} className={tabClass(activeTab === 'history')}>
              {t('preregistration.tabs.history', {
                count: historicalApplications.length,
                defaultValue: `Historique (${historicalApplications.length})`,
              })}
            </button>
          </div>

          {activeTab === 'history' ? (
            <div className="grid gap-3 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <Input
                  className="pl-10"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('preregistration.filters.search_placeholder', { defaultValue: 'Nom, téléphone ou email...' })}
                />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className={selectClass}>
                <option value="all">{t('preregistration.filters.status_all', { defaultValue: 'Tous les statuts' })}</option>
                <option value="accepted">{t('preregistration.filters.accepted', { defaultValue: 'Acceptées' })}</option>
                <option value="rejected">{t('preregistration.filters.rejected', { defaultValue: 'Rejetées' })}</option>
              </select>
              <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)} className={selectClass}>
                <option value="all">{t('preregistration.filters.sessions_all', { defaultValue: 'Toutes les sessions' })}</option>
                {sessions.map((session) => (
                  <option key={session} value={session}>
                    {session}
                  </option>
                ))}
              </select>
              <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} className={selectClass}>
                <option value="all">{t('preregistration.filters.programs_all', { defaultValue: 'Toutes les formations' })}</option>
                {programs.map((program) => (
                  <option key={program} value={program}>
                    {program}
                  </option>
                ))}
              </select>
              <Input type="date" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} />
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="p-0">
          {contextError ? (
            <div className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p className="font-bold">{t('preregistration.errors.load_error', { defaultValue: 'Impossible de charger les pré-inscriptions.' })}</p>
              <p>{contextError}</p>
            </div>
          ) : null}

          {actionError ? (
            <div className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {actionError}
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50/60">
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.candidate', { defaultValue: 'Candidat' })}
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.formation', { defaultValue: 'Formation' })}
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.session', { defaultValue: 'Session' })}
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.dates', { defaultValue: 'Dates' })}
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.status', { defaultValue: 'Statut' })}
                  </th>
                  <th className="px-6 py-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.table.actions', { defaultValue: 'Actions' })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center gap-3">
                        <Clock className="animate-spin text-blue-500" size={32} />
                        <p className="font-medium">{t('preregistration.table.loading', { defaultValue: 'Chargement des demandes...' })}</p>
                      </div>
                    </td>
                  </tr>
                ) : currentList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      <p className="font-medium">{t('preregistration.table.no_applications', { defaultValue: 'Aucune pré-inscription pour ce filtre.' })}</p>
                    </td>
                  </tr>
                ) : (
                  currentList.map((app) => (
                    <tr key={app.id} className="cursor-pointer transition-colors hover:bg-slate-50/60" onClick={() => setSelectedApp(app)}>
                      <td className="px-6 py-4">
                        <p className="font-black text-slate-900">{app.fullName}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <Phone size={12} /> {app.phone}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <Mail size={12} /> {app.email}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-700">{app.pack}</td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-700">{app.session}</td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        <p>
                          {t('preregistration.table.submitted', { defaultValue: 'Soumise' })}: {formatDateTime(app.preRegisteredAt)}
                        </p>
                        {app.processedAt ? (
                          <p className="mt-1">
                            {t('preregistration.table.processed', { defaultValue: 'Traitée' })}: {formatDateTime(app.processedAt)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={app.status} label={getStatusLabel(app.status)} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {app.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => void handleAccept(app)}
                                className="rounded-lg bg-emerald-100 p-2 text-emerald-600 transition-all hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
                                title={t('preregistration.modals.details.accept_btn', { defaultValue: 'Accepter' })}
                                disabled={actionLoadingId === app.id}
                              >
                                <CheckCircle2 size={18} />
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedApp(app);
                                  setShowRejectBox(true);
                                }}
                                className="rounded-lg bg-red-100 p-2 text-red-600 transition-all hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-60"
                                title={t('preregistration.modals.details.reject_btn', { defaultValue: 'Rejeter' })}
                                disabled={actionLoadingId === app.id}
                              >
                                <XCircle size={18} />
                              </button>
                            </>
                          ) : null}
                          <button
                            onClick={() => setSelectedApp(app)}
                            className="rounded-lg bg-slate-100 p-2 text-slate-500 transition-all hover:bg-slate-200"
                            title={t('preregistration.table.view', { defaultValue: 'Voir' })}
                          >
                            <Eye size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <AnimatePresence>
        {selectedApp ? (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setSelectedApp(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 20 }}
              className="relative flex w-full max-w-3xl flex-col max-h-[95vh] rounded-[2rem] bg-white shadow-2xl overflow-hidden"
            >
              <div className="flex items-start justify-between border-b border-slate-100 p-6">
                <div>
                  <h3 className="text-2xl font-black text-slate-900">{selectedApp.fullName}</h3>
                  <p className="mt-1 text-sm font-medium text-slate-500">{selectedApp.pack}</p>
                </div>
                <button onClick={() => setSelectedApp(null)} className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 p-6 scrollbar-thin scrollbar-thumb-slate-200">
                <div className="grid gap-4 md:grid-cols-2">
                  <DetailBlock
                    label={t('preregistration.modals.details.contact', { defaultValue: 'Contact' })}
                    value={`${selectedApp.phone} · ${selectedApp.email}`}
                  />
                  <DetailBlock label={t('preregistration.table.session', { defaultValue: 'Session' })} value={selectedApp.session} />
                  <DetailBlock
                    label={t('preregistration.modals.details.schedule', { defaultValue: 'Horaires préférés' })}
                    value={selectedApp.preferredSchedule || t('preregistration.modals.details.not_filled', { defaultValue: 'Non renseigné' })}
                  />
                  <DetailBlock
                    label={t('preregistration.modals.details.submitted_at', { defaultValue: 'Pré-inscription' })}
                    value={formatDateTime(selectedApp.preRegisteredAt)}
                  />
                  <DetailBlock label={t('preregistration.table.status', { defaultValue: 'Statut' })} value={getStatusLabel(selectedApp.status)} />
                  <DetailBlock
                    label={t('preregistration.modals.details.processed_by', { defaultValue: 'Traité par' })}
                    value={selectedApp.processedBy || t('preregistration.modals.details.waiting', { defaultValue: 'En attente' })}
                  />
                  <DetailBlock
                    label={t('preregistration.modals.details.processed_at', { defaultValue: 'Traitement' })}
                    value={selectedApp.processedAt ? formatDateTime(selectedApp.processedAt) : t('preregistration.modals.details.not_processed', { defaultValue: 'Non traité' })}
                  />
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {t('preregistration.modals.details.software_declared', { defaultValue: 'Logiciels déclarés' })}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedApp.softwareUsed.length > 0 ? (
                      selectedApp.softwareUsed.map((item) => (
                        <span key={item} className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-blue-700">
                          {item}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-400">{t('preregistration.modals.details.no_software', { defaultValue: 'Aucun logiciel précisé' })}</span>
                    )}
                  </div>
                </div>

                {selectedApp.status !== 'pending' ? (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {t('preregistration.modals.details.audit_title', { defaultValue: 'Audit de traitement' })}
                    </p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <DetailBlock
                        label={t('preregistration.modals.details.audit_action', { defaultValue: 'Action' })}
                        value={
                          selectedApp.processingAction === 'accepted'
                            ? t('preregistration.statuses.accepted', { defaultValue: 'Acceptée' })
                            : t('preregistration.statuses.rejected', { defaultValue: 'Rejetée' })
                        }
                      />
                      <DetailBlock
                        label={t('preregistration.modals.details.student_linked', { defaultValue: 'Élève créé' })}
                        value={selectedApp.linkedStudentId || t('preregistration.modals.details.none', { defaultValue: 'Aucun' })}
                      />
                      <DetailBlock
                        label={t('preregistration.modals.details.rejection_reason', { defaultValue: 'Motif de rejet' })}
                        value={selectedApp.rejectionReason || t('preregistration.modals.details.not_filled', { defaultValue: 'Non renseigné' })}
                        className="md:col-span-2"
                      />
                    </div>
                  </div>
                ) : null}

                {showRejectBox && selectedApp.status === 'pending' ? (
                  <div className="rounded-2xl border border-red-100 bg-red-50 p-5">
                    <p className="text-sm font-black text-red-700">
                      {t('preregistration.modals.details.confirm_reject', { defaultValue: 'Confirmer le rejet' })}
                    </p>
                    <textarea
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder={t('preregistration.modals.details.reason_placeholder', { defaultValue: 'Motif de rejet (optionnel)' })}
                      className="mt-3 min-h-24 w-full rounded-2xl border border-red-100 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-300"
                    />
                  </div>
                ) : null}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-6">
                <Button variant="outline" onClick={() => setSelectedApp(null)}>
                  {t('preregistration.modals.details.close', { defaultValue: 'Fermer' })}
                </Button>
                {selectedApp.status === 'pending' ? (
                  <>
                    {!showRejectBox ? (
                      <Button
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => setShowRejectBox(true)}
                      >
                        {t('preregistration.modals.details.reject_btn', { defaultValue: 'Rejeter' })}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => void handleReject(selectedApp)}
                        disabled={actionLoadingId === selectedApp.id}
                      >
                        {t('preregistration.modals.details.confirm_reject', { defaultValue: 'Confirmer le rejet' })}
                      </Button>
                    )}
                    <Button onClick={() => void handleAccept(selectedApp)} disabled={actionLoadingId === selectedApp.id}>
                      {actionLoadingId === selectedApp.id
                        ? t('preregistration.modals.details.processing', { defaultValue: 'Traitement...' })
                        : t('preregistration.modals.details.accept_btn', { defaultValue: 'Accepter' })}
                    </Button>
                  </>
                ) : null}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const DetailBlock: React.FC<{ label: string; value: string; className?: string }> = ({ label, value, className }) => (
  <div className={cn('rounded-2xl border border-slate-100 bg-white p-4', className)}>
    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-2 text-sm font-medium text-slate-700">{value}</p>
  </div>
);

const StatusBadge: React.FC<{ status: PreRegistration['status']; label: string }> = ({ status, label }) => (
  <span
    className={cn(
      'rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest',
      status === 'pending'
        ? 'bg-amber-50 text-amber-700'
        : status === 'accepted'
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-red-50 text-red-700'
    )}
  >
    {label}
  </span>
);

function tabClass(active: boolean) {
  return cn(
    'rounded-full px-4 py-2 text-xs font-black uppercase tracking-widest transition-all',
    active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
  );
}

const selectClass = 'h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-[#1e40af]';
