import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, FileBadge2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { apiRequest } from '@/src/lib/api';
import { cn } from '@/src/lib/utils';
import type { UserRole } from '@/src/views/Auth/types';
import type {
  AttestationStatus,
  DefenseCandidate,
  DefenseCandidateType,
  DefenseDay,
  DefenseEligibleCandidate,
  DefenseJuryMember,
  DefenseSessionDetail,
  DefenseSessionListItem,
  DefenseSessionStatus,
  DefenseSessionType,
  DefenseStatus,
  DefenseResultStatus,
} from '@/src/types/defense';

interface Props {
  currentUser: { role: UserRole; name: string };
}

const canManage = (role: UserRole) => role === 'admin' || role === 'secretary';
const canView = (role: UserRole) => role === 'admin' || role === 'secretary' || role === 'personnel';

const emptySession = { name: '', sessionType: 'defense_and_certificate' as DefenseSessionType, startDate: '', endDate: '', description: '', status: 'draft' as DefenseSessionStatus };
const emptyDay = { defenseDate: '', maxCandidates: '10', notes: '' };
const emptyCandidate = {
  userId: '', defenseDayId: '', rankOrder: '1', scheduledTime: '', juryPresidentId: '', juryMember1Id: '', juryMember2Id: '', supervisorId: '',
  defenseStatus: 'scheduled' as DefenseStatus, resultStatus: 'pending' as DefenseResultStatus, attestationStatus: 'pending' as AttestationStatus, attestationDeliveryDate: '', notes: '',
};

export const DefenseSessionsView: React.FC<Props> = ({ currentUser }) => {
  const { t, i18n } = useTranslation();
  const [sessions, setSessions] = useState<DefenseSessionListItem[]>([]);
  const [detail, setDetail] = useState<DefenseSessionDetail | null>(null);
  const [eligible, setEligible] = useState<DefenseEligibleCandidate[]>([]);
  const [jury, setJury] = useState<DefenseJuryMember[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | DefenseSessionStatus>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionModal, setSessionModal] = useState(false);
  const [dayModal, setDayModal] = useState(false);
  const [candidateModal, setCandidateModal] = useState(false);
  const [editingSession, setEditingSession] = useState<DefenseSessionDetail | null>(null);
  const [editingDay, setEditingDay] = useState<DefenseDay | null>(null);
  const [editingCandidate, setEditingCandidate] = useState<DefenseCandidate | null>(null);
  const [sessionForm, setSessionForm] = useState(emptySession);
  const [dayForm, setDayForm] = useState(emptyDay);
  const [candidateForm, setCandidateForm] = useState(emptyCandidate);

  const loadAll = async (sessionId?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const [sessionRows, eligibleRows, juryRows] = await Promise.all([
        apiRequest<DefenseSessionListItem[]>('/api/defense-sessions', { role: currentUser.role }),
        apiRequest<DefenseEligibleCandidate[]>('/api/defense-eligible-candidates', { role: currentUser.role }),
        apiRequest<DefenseJuryMember[]>('/api/defense-jury-members', { role: currentUser.role }),
      ]);
      const safeSessions = Array.isArray(sessionRows) ? sessionRows : [];
      setSessions(safeSessions);
      setEligible(Array.isArray(eligibleRows) ? eligibleRows : []);
      setJury(Array.isArray(juryRows) ? juryRows : []);
      const target = sessionId ?? detail?.id ?? safeSessions[0]?.id;
      if (target) {
        setDetail(await apiRequest<DefenseSessionDetail>(`/api/defense-sessions/${target}`, { role: currentUser.role }));
      } else {
        setDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('defenses.errors.load_failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canView(currentUser.role)) {
      setError(t('defenses.errors.access_denied'));
      setLoading(false);
      return;
    }
    loadAll();
  }, [currentUser.role]);

  const visibleSessions = useMemo(() => sessions.filter((item) => {
    const okSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const okStatus = filter === 'all' || item.status === filter;
    return okSearch && okStatus;
  }), [sessions, search, filter]);

  const selectableCandidates = useMemo(() => {
    const assigned = new Set(detail?.candidates.map((item) => item.userId) ?? []);
    return eligible.filter((item) => !assigned.has(item.userId) || item.userId === editingCandidate?.userId);
  }, [eligible, detail, editingCandidate]);

  const candidateType = selectableCandidates.find((item) => item.userId === candidateForm.userId)?.candidateType ?? 'student';

  const typeLabel = (type: DefenseSessionType) => {
    return t(`defenses.types.${type}`);
  };

  const statusLabel = (status: DefenseSessionStatus | DefenseStatus | DefenseResultStatus | AttestationStatus) => {
    return t(`defenses.status.${status}`);
  };

  const fmt = (value: string) => {
    return new Date(value).toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const openSession = (session?: DefenseSessionDetail | null) => {
    setEditingSession(session || detail);
    const source = session || detail;
    setSessionForm(source ? { name: source.name, sessionType: source.sessionType, startDate: source.startDate, endDate: source.endDate, description: source.description || '', status: source.status } : emptySession);
    setSessionModal(true);
  };

  const openDay = (day?: DefenseDay) => {
    setEditingDay(day || null);
    setDayForm(day ? { defenseDate: day.defenseDate, maxCandidates: String(day.maxCandidates), notes: day.notes || '' } : emptyDay);
    setDayModal(true);
  };

  const openCandidate = (candidate?: DefenseCandidate) => {
    setEditingCandidate(candidate || null);
    setCandidateForm(candidate ? {
      userId: candidate.userId, defenseDayId: String(candidate.defenseDayId), rankOrder: String(candidate.rankOrder), scheduledTime: candidate.scheduledTime || '',
      juryPresidentId: candidate.juryPresidentId || '', juryMember1Id: candidate.juryMember1Id || '', juryMember2Id: candidate.juryMember2Id || '', supervisorId: candidate.supervisorId || '',
      defenseStatus: candidate.defenseStatus, resultStatus: candidate.resultStatus, attestationStatus: candidate.attestationStatus, attestationDeliveryDate: candidate.attestationDeliveryDate || '', notes: candidate.notes || '',
    } : { ...emptyCandidate, defenseDayId: detail?.days[0] ? String(detail.days[0].id) : '' });
    setCandidateModal(true);
  };

  const saveSession = async () => {
    try {
      if (editingSession) {
        await apiRequest(`/api/defense-sessions/${editingSession.id}`, { method: 'PUT', role: currentUser.role, body: JSON.stringify(sessionForm) });
        await loadAll(editingSession.id);
      } else {
        const created = await apiRequest<DefenseSessionDetail>('/api/defense-sessions', { method: 'POST', role: currentUser.role, body: JSON.stringify({ ...sessionForm, createdBy: currentUser.name }) });
        await loadAll(created.id);
      }
      setSessionModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('defenses.errors.session_save_failed'));
    }
  };

  const saveDay = async () => {
    if (!detail) return;
    try {
      const payload = { defenseDate: dayForm.defenseDate, maxCandidates: Number(dayForm.maxCandidates), notes: dayForm.notes };
      if (editingDay) await apiRequest(`/api/defense-days/${editingDay.id}`, { method: 'PUT', role: currentUser.role, body: JSON.stringify(payload) });
      else await apiRequest('/api/defense-days', { method: 'POST', role: currentUser.role, body: JSON.stringify({ ...payload, sessionId: detail.id }) });
      await loadAll(detail.id);
      setDayModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('defenses.errors.day_save_failed'));
    }
  };

  const saveCandidate = async () => {
    if (!detail) return;
    try {
      const payload = {
        sessionId: detail.id, defenseDayId: Number(candidateForm.defenseDayId), userId: candidateForm.userId, candidateType: candidateType as DefenseCandidateType, rankOrder: Number(candidateForm.rankOrder),
        scheduledTime: candidateForm.scheduledTime || null, juryPresidentId: candidateForm.juryPresidentId || null, juryMember1Id: candidateForm.juryMember1Id || null, juryMember2Id: candidateForm.juryMember2Id || null,
        supervisorId: candidateForm.supervisorId || null, defenseStatus: candidateForm.defenseStatus, resultStatus: candidateForm.resultStatus, attestationStatus: candidateForm.attestationStatus,
        attestationDeliveryDate: candidateForm.attestationDeliveryDate || null, notes: candidateForm.notes,
      };
      if (editingCandidate) await apiRequest(`/api/defense-candidates/${editingCandidate.id}`, { method: 'PUT', role: currentUser.role, body: JSON.stringify(payload) });
      else await apiRequest('/api/defense-candidates', { method: 'POST', role: currentUser.role, body: JSON.stringify(payload) });
      await loadAll(detail.id);
      setCandidateModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('defenses.errors.candidate_save_failed'));
    }
  };

  const remove = async (url: string) => {
    try {
      await apiRequest(url, { method: 'DELETE', role: currentUser.role });
      await loadAll(detail?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('defenses.errors.delete_failed'));
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900"><FileBadge2 className="text-[#1e40af]" size={32} />{t('defenses.title')}</h1>
          <p className="mt-1 font-medium text-slate-500">{t('defenses.subtitle')}</p>
        </div>
        {canManage(currentUser.role) ? <Button className="flex gap-2" onClick={() => openSession(null)}><Plus size={18} />{t('defenses.actions.create_session')}</Button> : null}
      </div>
      {error ? <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">{error}</div> : null}
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><Input className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('defenses.filters.search_placeholder')} /></div>
            <div className="flex flex-wrap gap-2">
              {(['all', 'draft', 'planned', 'in_progress', 'completed', 'cancelled'] as const).map((status) => (
                <button key={status} onClick={() => setFilter(status)} className={cn('rounded-full px-3 py-2 text-[10px] font-black uppercase tracking-widest', filter === status ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500')}>
                  {status === 'all' ? t('defenses.filters.all') : statusLabel(status)}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? <div className="rounded-2xl bg-slate-50 p-8 text-center text-slate-400">{t('defenses.loading')}</div> : visibleSessions.map((item) => (
              <button key={item.id} onClick={() => loadAll(item.id)} className={cn('w-full rounded-[1.5rem] border p-5 text-left', detail?.id === item.id ? 'border-blue-200 bg-blue-50/70' : 'border-slate-200 bg-white')}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-lg font-black text-slate-900">{item.name}</p><p className="text-sm text-slate-500">{typeLabel(item.sessionType)}</p></div><Pill label={statusLabel(item.status)} tone={item.status} /></div>
                <div className="mt-3 grid gap-2 text-xs text-slate-500 md:grid-cols-3"><span>{fmt(item.startDate)} - {fmt(item.endDate)}</span><span>{item.dayCount} {t('defenses.stats.days_count')}</span><span>{item.candidateCount} {t('defenses.stats.candidates_count')}</span></div>
                {canManage(currentUser.role) ? <div className="mt-4 flex gap-2"><span onClick={(e) => { e.stopPropagation(); loadAll(item.id); openSession({ ...item, days: detail?.id === item.id ? detail.days : [], candidates: detail?.id === item.id ? detail.candidates : [], jurySummary: detail?.id === item.id ? detail.jurySummary : [] }); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600"><Pencil size={14} />{t('defenses.actions.edit')}</span><span onClick={(e) => { e.stopPropagation(); remove(`/api/defense-sessions/${item.id}`); }} className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600"><Trash2 size={14} />{t('defenses.actions.delete')}</span></div> : null}
              </button>
            ))}</CardContent>
        </Card>
        <div className="space-y-6">
          {detail ? (
            <>
              <Card>
                <CardHeader><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><CardTitle className="text-2xl font-black">{detail.name}</CardTitle><CardDescription>{detail.description || t('defenses.details.no_notes')}</CardDescription></div><div className="flex gap-2"><Pill label={statusLabel(detail.status)} tone={detail.status} /><Pill label={typeLabel(detail.sessionType)} tone="neutral" /></div></div></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-4"><MiniMetric icon={CalendarDays} label={t('defenses.details.period')} value={`${fmt(detail.startDate)} - ${fmt(detail.endDate)}`} /><MiniMetric icon={Users} label={t('defenses.details.jurys')} value={String(detail.jurySummary.filter((x) => x.assignedCount > 0).length)} /><MiniMetric icon={FileBadge2} label={t('defenses.details.candidates')} value={String(detail.candidates.length)} /><MiniMetric icon={CalendarDays} label={t('defenses.details.days')} value={String(detail.days.length)} /></CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-4"><div><CardTitle className="text-xl font-black">{t('defenses.details.days')}</CardTitle><CardDescription>{t('defenses.details.days_subtitle')}</CardDescription></div>{canManage(currentUser.role) ? <Button variant="outline" className="gap-2" onClick={() => openDay()}><Plus size={16} />{t('defenses.actions.add_day')}</Button> : null}</CardHeader>
                <CardContent className="space-y-4">{detail.days.map((day) => (
                  <div key={day.id} className="rounded-[1.5rem] border border-slate-200 p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-lg font-black text-slate-900">{fmt(day.defenseDate)}</p><p className="text-sm text-slate-500">{day.notes || t('defenses.details.no_notes')}</p></div><div className="flex flex-wrap gap-2"><Pill label={`${day.candidateCount}/${day.maxCandidates} ${t('defenses.details.candidates_label')}`} tone="neutral" /><Pill label={`${day.remainingSlots} ${t('defenses.details.slots_label')}`} tone={day.remainingSlots > 0 ? 'planned' : 'cancelled'} />{canManage(currentUser.role) ? <><button className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600" onClick={() => openDay(day)}>{t('defenses.actions.edit')}</button><button className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600" onClick={() => remove(`/api/defense-days/${day.id}`)}>{t('defenses.actions.delete')}</button></> : null}</div></div>
                    <div className="mt-4 space-y-2">{detail.candidates.filter((c) => c.defenseDayId === day.id).sort((a, b) => a.rankOrder - b.rankOrder).map((candidate) => (
                      <div key={candidate.id} className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-4 lg:flex-row lg:items-center lg:justify-between">
                        <div><p className="font-bold text-slate-900">{candidate.rankOrder}{t('defenses.details.rank_suffix')} {t('defenses.details.passage')} · {candidate.candidateName}</p><p className="text-sm text-slate-500">{candidate.formation} · {candidate.candidateType === 'trainee' ? t('users.roles.intern') : t('users.roles.student')}</p><p className="text-xs text-slate-400">{t('defenses.details.jury')}: {candidate.juryPresidentName || '-'} / {candidate.juryMember1Name || '-'} / {candidate.juryMember2Name || '-'}</p></div>
                        <div className="flex flex-wrap gap-2"><Pill label={candidate.scheduledTime || t('defenses.details.free_time')} tone="neutral" /><Pill label={statusLabel(candidate.defenseStatus)} tone={candidate.defenseStatus} /><Pill label={statusLabel(candidate.resultStatus)} tone={candidate.resultStatus} /><Pill label={`${t('defenses.details.attestation')} ${statusLabel(candidate.attestationStatus)}`} tone={candidate.attestationStatus} />{canManage(currentUser.role) ? <><button className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600" onClick={() => openCandidate(candidate)}>{t('defenses.actions.edit')}</button><button className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600" onClick={() => remove(`/api/defense-candidates/${candidate.id}`)}>{t('defenses.actions.remove')}</button></> : null}</div>
                      </div>
                    ))}</div>
                  </div>
                ))}</CardContent>
              </Card>
              <div className="grid gap-6 xl:grid-cols-2">
                <Card><CardHeader className="flex flex-row items-center justify-between gap-4"><div><CardTitle className="text-xl font-black">{t('defenses.details.eligible_candidates')}</CardTitle><CardDescription>{t('defenses.details.eligible_subtitle')}</CardDescription></div>{canManage(currentUser.role) ? <Button variant="outline" className="gap-2" onClick={() => openCandidate()}><Plus size={16} />{t('defenses.actions.add')}</Button> : null}</CardHeader><CardContent className="space-y-3">{eligible.map((candidate) => <div key={candidate.userId} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="font-bold text-slate-900">{candidate.fullName}</p><p className="text-sm text-slate-500">{candidate.formation}</p><p className="mt-2 text-xs font-bold uppercase tracking-widest text-blue-600">{candidate.eligibilityLabel}</p></div>)}</CardContent></Card>
                <Card><CardHeader><CardTitle className="text-xl font-black">{t('defenses.details.jury_recap')}</CardTitle><CardDescription>{t('defenses.details.jury_subtitle')}</CardDescription></CardHeader><CardContent className="space-y-3">{detail.jurySummary.map((member) => <div key={member.juryId} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"><div><p className="font-bold text-slate-900">{member.juryName}</p><p className="text-xs text-slate-500">{t('defenses.details.assignments')}</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">{member.assignedCount}</span></div>)}</CardContent></Card>
              </div>
            </>
          ) : <Card><CardContent className="p-12 text-center text-slate-400">{t('defenses.details.no_session_selected')}</CardContent></Card>}
        </div>
      </div>

      <AnimatePresence>{sessionModal ? <Modal title={editingSession ? t('defenses.modals.session.title_edit') : t('defenses.modals.session.title_new')} onClose={() => setSessionModal(false)}><div className="grid gap-4 md:grid-cols-2"><Field label={t('defenses.modals.session.label_name')}><Input value={sessionForm.name} onChange={(e) => setSessionForm((p) => ({ ...p, name: e.target.value }))} /></Field><Field label={t('defenses.modals.session.label_type')}><select value={sessionForm.sessionType} onChange={(e) => setSessionForm((p) => ({ ...p, sessionType: e.target.value as DefenseSessionType }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="defense_only">{t('defenses.types.defense_only')}</option><option value="certificate_only">{t('defenses.types.certificate_only')}</option><option value="defense_and_certificate">{t('defenses.types.defense_and_certificate')}</option></select></Field><Field label={t('defenses.table.start_date')}><Input type="date" value={sessionForm.startDate} onChange={(e) => setSessionForm((p) => ({ ...p, startDate: e.target.value }))} /></Field><Field label={t('defenses.table.end_date')}><Input type="date" value={sessionForm.endDate} onChange={(e) => setSessionForm((p) => ({ ...p, endDate: e.target.value }))} /></Field><Field label={t('defenses.table.status')}><select value={sessionForm.status} onChange={(e) => setSessionForm((p) => ({ ...p, status: e.target.value as DefenseSessionStatus }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="draft">{t('defenses.status.draft')}</option><option value="planned">{t('defenses.status.planned')}</option><option value="in_progress">{t('defenses.status.in_progress')}</option><option value="completed">{t('defenses.status.completed')}</option><option value="cancelled">{t('defenses.status.cancelled')}</option></select></Field><Field label={t('defenses.modals.session.label_description')} className="md:col-span-2"><textarea value={sessionForm.description} onChange={(e) => setSessionForm((p) => ({ ...p, description: e.target.value }))} className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" /></Field></div><Actions onCancel={() => setSessionModal(false)} onSave={saveSession} t={t} /></Modal> : null}</AnimatePresence>

      <AnimatePresence>{dayModal ? <Modal title={editingDay ? t('defenses.modals.day.title_edit') : t('defenses.modals.day.title_new')} onClose={() => setDayModal(false)}><div className="grid gap-4 md:grid-cols-2"><Field label={t('defenses.modals.day.label_date')}><Input type="date" value={dayForm.defenseDate} onChange={(e) => setDayForm((p) => ({ ...p, defenseDate: e.target.value }))} /></Field><Field label={t('defenses.modals.day.label_max_candidates')}><Input type="number" min={5} max={10} value={dayForm.maxCandidates} onChange={(e) => setDayForm((p) => ({ ...p, maxCandidates: e.target.value }))} /></Field><Field label={t('defenses.modals.day.label_notes')} className="md:col-span-2"><textarea value={dayForm.notes} onChange={(e) => setDayForm((p) => ({ ...p, notes: e.target.value }))} className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" /></Field></div><Actions onCancel={() => setDayModal(false)} onSave={saveDay} t={t} /></Modal> : null}</AnimatePresence>

      <AnimatePresence>{candidateModal ? <Modal title={editingCandidate ? t('defenses.modals.candidate.title_edit') : t('defenses.modals.candidate.title_new')} onClose={() => setCandidateModal(false)}><div className="grid gap-4 md:grid-cols-2"><Field label={t('defenses.modals.candidate.label_candidate')}><select disabled={Boolean(editingCandidate)} value={candidateForm.userId} onChange={(e) => setCandidateForm((p) => ({ ...p, userId: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="">{t('defenses.actions.select')}</option>{selectableCandidates.map((item) => <option key={item.userId} value={item.userId}>{item.fullName} · {item.eligibilityLabel}</option>)}</select></Field><Field label={t('defenses.modals.candidate.label_day')}><select value={candidateForm.defenseDayId} onChange={(e) => setCandidateForm((p) => ({ ...p, defenseDayId: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="">{t('defenses.actions.select')}</option>{detail?.days.map((day) => <option key={day.id} value={day.id}>{fmt(day.defenseDate)} · {day.remainingSlots} {t('defenses.details.slots_label')}</option>)}</select></Field><Field label={t('defenses.modals.candidate.label_rank')}><Input type="number" min={1} value={candidateForm.rankOrder} onChange={(e) => setCandidateForm((p) => ({ ...p, rankOrder: e.target.value }))} /></Field><Field label={t('defenses.modals.candidate.label_time')}><Input type="time" value={candidateForm.scheduledTime} onChange={(e) => setCandidateForm((p) => ({ ...p, scheduledTime: e.target.value }))} /></Field><Field label={t('defenses.modals.candidate.label_president')}>{jurySelect(candidateForm.juryPresidentId, (v) => setCandidateForm((p) => ({ ...p, juryPresidentId: v })), jury, t)}</Field><Field label={t('defenses.modals.candidate.label_member1')}>{jurySelect(candidateForm.juryMember1Id, (v) => setCandidateForm((p) => ({ ...p, juryMember1Id: v })), jury, t)}</Field><Field label={t('defenses.modals.candidate.label_member2')}>{jurySelect(candidateForm.juryMember2Id, (v) => setCandidateForm((p) => ({ ...p, juryMember2Id: v })), jury, t)}</Field><Field label={t('defenses.modals.candidate.label_supervisor')}>{jurySelect(candidateForm.supervisorId, (v) => setCandidateForm((p) => ({ ...p, supervisorId: v })), jury, t)}</Field><Field label={t('defenses.modals.candidate.label_status')}><select value={candidateForm.defenseStatus} onChange={(e) => setCandidateForm((p) => ({ ...p, defenseStatus: e.target.value as DefenseStatus }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="scheduled">{t('defenses.status.scheduled')}</option><option value="completed">{t('defenses.status.completed')}</option><option value="absent">{t('defenses.status.absent')}</option><option value="postponed">{t('defenses.status.postponed')}</option></select></Field><Field label={t('defenses.modals.candidate.label_result')}><select value={candidateForm.resultStatus} onChange={(e) => setCandidateForm((p) => ({ ...p, resultStatus: e.target.value as DefenseResultStatus }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="pending">{t('defenses.status.pending')}</option><option value="passed">{t('defenses.status.passed')}</option><option value="failed">{t('defenses.status.failed')}</option></select></Field><Field label={t('defenses.modals.candidate.label_attestation')}><select value={candidateForm.attestationStatus} onChange={(e) => setCandidateForm((p) => ({ ...p, attestationStatus: e.target.value as AttestationStatus }))} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="pending">{t('defenses.status.pending')}</option><option value="ready">{t('defenses.status.ready')}</option><option value="delivered">{t('defenses.status.delivered')}</option></select></Field><Field label={t('defenses.modals.candidate.label_delivery_date')}><Input type="date" value={candidateForm.attestationDeliveryDate} onChange={(e) => setCandidateForm((p) => ({ ...p, attestationDeliveryDate: e.target.value }))} /></Field><Field label={t('defenses.modals.day.label_notes')} className="md:col-span-2"><textarea value={candidateForm.notes} onChange={(e) => setCandidateForm((p) => ({ ...p, notes: e.target.value }))} className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" /></Field></div><Actions onCancel={() => setCandidateModal(false)} onSave={saveCandidate} t={t} /></Modal> : null}</AnimatePresence>
    </div>
  );
};

function jurySelect(value: string, onChange: (value: string) => void, list: DefenseJuryMember[], t: any) {
  return <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="">{t('defenses.actions.none')}</option>{list.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.specialty}</option>)}</select>;
}

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => <div className="fixed inset-0 z-[140] flex items-center justify-center p-4"><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/60" onClick={onClose} /><motion.div initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 20 }} className="relative w-full max-w-4xl rounded-[2rem] bg-white shadow-2xl"><div className="border-b border-slate-100 p-6"><h3 className="text-2xl font-black text-slate-900">{title}</h3></div><div className="p-6">{children}</div></motion.div></div>;

const Actions: React.FC<{ onCancel: () => void; onSave: () => void; t: any }> = ({ onCancel, onSave, t }) => <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-6"><Button variant="outline" onClick={onCancel}>{t('defenses.actions.cancel')}</Button><Button onClick={onSave}>{t('defenses.actions.save')}</Button></div>;
const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({ label, children, className }) => <div className={cn('space-y-2', className)}><label className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</label>{children}</div>;
const MiniMetric: React.FC<{ icon: React.ComponentType<{ size?: number; className?: string }>; label: string; value: string }> = ({ icon: Icon, label, value }) => <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4"><div className="flex items-center gap-3"><div className="rounded-xl bg-white p-3 text-blue-700 shadow-sm"><Icon size={18} /></div><div><p className="text-xs font-black uppercase tracking-widest text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div></div></div>;
const Pill: React.FC<{ label: string; tone: string }> = ({ label, tone }) => <span className={cn('rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest', tone === 'draft' ? 'bg-slate-100 text-slate-700' : tone === 'planned' || tone === 'ready' ? 'bg-blue-50 text-blue-700' : tone === 'in_progress' || tone === 'scheduled' || tone === 'pending' || tone === 'neutral' ? 'bg-amber-50 text-amber-700' : tone === 'completed' || tone === 'passed' || tone === 'delivered' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>{label}</span>;
