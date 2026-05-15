import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, CalendarRange, Plus, Search, Users, X, UserPlus, Trash2, Calendar, CheckCircle2, Clock, Pencil, IdCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { StudentIdentityCardModal, type StudentIdentityCardData } from '@/src/components/students/StudentIdentityCardModal';
import { cn } from '@/src/lib/utils';
import { apiRequest } from '@/src/lib/api';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { User } from '@/src/views/Auth/types';
import {
  deleteEnrollment,
  fetchEnrollments,
  fetchSessions,
  fetchStudents,
  fetchTrainings,
  provisionStudentAccount,
  saveEnrollment,
  saveSession,
} from '@/src/services/astaService';

function formatDate(date?: string, locale: string = 'fr-FR') {
  if (!date) {
    return '-';
  }
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return '-';
  }
  return parsed.toLocaleDateString(locale);
}

function toSessionBadge(status: string, t: any) {
  if (status === 'open' || status === 'ongoing') {
    return { label: t('sessions_manager.badges.ongoing'), className: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
  }
  if (status === 'completed') {
    return { label: t('sessions_manager.badges.completed'), className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  if (status === 'cancelled') {
    return { label: t('sessions_manager.badges.cancelled'), className: 'bg-red-100 text-red-700 border-red-200' };
  }
  return { label: t('sessions_manager.badges.upcoming'), className: 'bg-blue-100 text-blue-700 border-blue-200' };
}

function isRegistrationFeePaid(enrollment: any) {
  const registrationFee = Number(enrollment.registrationFee || 0);
  if (registrationFee <= 0) {
    return false;
  }

  const payments = [...(enrollment.payments || [])].sort(
    (left: any, right: any) => new Date(left.paymentDate).getTime() - new Date(right.paymentDate).getTime()
  );

  let registrationRemaining = registrationFee;

  for (const payment of payments) {
    const note = String(payment.notes || '').toLowerCase();
    const amount = Number(payment.amount || 0);
    const explicitRegistration = note.includes('inscription');
    const explicitTuition = note.includes('scolarite') || note.includes('formation') || note.includes('tuition');

    if (explicitTuition) {
      continue;
    }

    if (explicitRegistration || registrationRemaining > 0) {
      const applied = Math.min(amount, registrationRemaining);
      registrationRemaining = Math.max(0, registrationRemaining - applied);
    }
  }

  return registrationRemaining <= 0;
}

interface SessionManagerProps {
  user?: User;
}

export const SessionManager: React.FC<SessionManagerProps> = ({ user }) => {
  const { t, i18n } = useTranslation();
  const isAdmin = user?.role === 'admin';
  const sessionsState = useAsyncData(fetchSessions);
  const enrollmentsState = useAsyncData(fetchEnrollments);
  const studentsState = useAsyncData(fetchStudents);
  const trainingsState = useAsyncData(fetchTrainings);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewSessionModalOpen, setIsNewSessionModalOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [enrollmentSuccess, setEnrollmentSuccess] = useState<{
    studentId: string;
    studentName: string;
    studentCode: string;
    sessionName: string;
    trainingTitle: string;
    registrationFee: number;
    tuitionFee: number;
    accountEmail?: string;
    generatedPassword?: string;
  } | null>(null);
  const [provisioningPassword, setProvisioningPassword] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<{
    enrollmentId: string;
    studentName: string;
    sessionName: string;
  } | null>(null);
  const [studentRoster, setStudentRoster] = useState<any[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [selectedStudentCard, setSelectedStudentCard] = useState<StudentIdentityCardData | StudentIdentityCardData[] | null>(null);

  const [newSession, setNewSession] = useState({
    name: '',
    trainingId: '',
    startDate: '',
    endDate: '',
    capacity: 15,
    status: 'draft' as 'draft' | 'open' | 'ongoing' | 'completed' | 'cancelled',
    location: '',
    preferredSchedule: '',
    daysOfWeek: [] as string[],
  });

  const DAYS_OF_WEEK = [
    { id: 'monday', label: t('common.days.monday') },
    { id: 'tuesday', label: t('common.days.tuesday') },
    { id: 'wednesday', label: t('common.days.wednesday') },
    { id: 'thursday', label: t('common.days.thursday') },
    { id: 'friday', label: t('common.days.friday') },
    { id: 'saturday', label: t('common.days.saturday') },
    { id: 'sunday', label: t('common.days.sunday') },
  ];

  const sessions = sessionsState.data || [];
  const enrollments = enrollmentsState.data || [];
  const students = studentsState.data || [];
  const trainings = trainingsState.data || [];

  const sessionsWithStudents = useMemo(
    () =>
      sessions.map((session) => {
        const linkedEnrollments = enrollments.filter((enrollment) => enrollment.sessionId === session.id);
        return {
          ...session,
          enrollments: linkedEnrollments,
          studentsCount: linkedEnrollments.length,
        };
      }),
    [enrollments, sessions]
  );

  const filteredSessions = useMemo(
    () =>
      sessionsWithStudents.filter((session) => {
        const haystack = `${session.name} ${session.trainingTitle || ''}`.toLowerCase();
        return haystack.includes(searchQuery.toLowerCase());
      }),
    [searchQuery, sessionsWithStudents]
  );

  const selectedSession = useMemo(
    () => sessionsWithStudents.find((session) => session.id === selectedSessionId) || null,
    [selectedSessionId, sessionsWithStudents]
  );

  React.useEffect(() => {
    let active = true;

    const loadRoster = async () => {
      if (!selectedSession || user?.role !== 'student') {
        setStudentRoster([]);
        return;
      }

      setLoadingRoster(true);
      try {
        const payload = await apiRequest<{ enrollments: any[] }>(`/api/supabase/sessions/${selectedSession.id}/roster`);
        if (active) {
          setStudentRoster(payload.enrollments || []);
        }
      } catch (error) {
        if (active) {
          console.error('Impossible de charger la cohorte complete de la session:', error);
          setStudentRoster([]);
        }
      } finally {
        if (active) {
          setLoadingRoster(false);
        }
      }
    };

    void loadRoster();
    return () => {
      active = false;
    };
  }, [selectedSession, user?.role]);

  const sessionDetailEnrollments = useMemo(() => {
    if (!selectedSession) {
      return [];
    }
    return user?.role === 'student' ? studentRoster : selectedSession.enrollments;
  }, [selectedSession, studentRoster, user?.role]);

  const availableStudents = useMemo(() => {
    if (!selectedSession) {
      return [];
    }
    const alreadyEnrolled = new Set(selectedSession.enrollments.map((enrollment) => enrollment.studentId));
    return students.filter((student) => !alreadyEnrolled.has(student.id));
  }, [selectedSession, students]);

  const totalStudents = sessionsWithStudents.reduce((sum, session) => sum + session.studentsCount, 0);
  const totalCapacity = sessionsWithStudents.reduce((sum, session) => sum + session.maxStudents, 0);

  const openStudentCard = (enrollment: any) => {
    if (!selectedSession) {
      return;
    }

    setSelectedStudentCard({
      studentName: enrollment.studentName || t('common.roles.student'),
      studentCode: enrollment.studentCode || 'EN COURS',
      trainingTitle: selectedSession.trainingTitle || enrollment.trainingTitle || t('common.labels.formation'),
      sessionName: selectedSession.name,
      sessionStartDate: selectedSession.startDate,
      sessionEndDate: selectedSession.endDate,
      balanceDue: enrollment.balanceDue || 0,
      paymentStatus: enrollment.paymentStatus || 'unpaid',
      preferredSchedule: selectedSession.preferredSchedule,
      centerLabel: 'ASTA Training Academy',
    });
  };

  const openAllStudentCards = () => {
    if (!selectedSession || sessionDetailEnrollments.length === 0) {
      return;
    }

    const cardsData = sessionDetailEnrollments.map((enrollment: any) => ({
      studentName: enrollment.studentName || t('common.roles.student'),
      studentCode: enrollment.studentCode || 'EN COURS',
      trainingTitle: selectedSession.trainingTitle || enrollment.trainingTitle || t('common.labels.formation'),
      sessionName: selectedSession.name,
      sessionStartDate: selectedSession.startDate,
      sessionEndDate: selectedSession.endDate,
      balanceDue: enrollment.balanceDue || 0,
      paymentStatus: enrollment.paymentStatus || 'unpaid',
      preferredSchedule: selectedSession.preferredSchedule,
      centerLabel: 'ASTA Training Academy',
    }));

    setSelectedStudentCard(cardsData);
  };

  const refreshAll = async () => {
    await Promise.all([sessionsState.refresh(), enrollmentsState.refresh(), studentsState.refresh(), trainingsState.refresh()]);
  };

  const handleCreateSession = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newSession.trainingId || !newSession.name) {
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      await saveSession({
        id: editingSessionId || undefined,
        trainingId: newSession.trainingId,
        name: newSession.name,
        startDate: newSession.startDate,
        endDate: newSession.endDate,
        maxStudents: newSession.capacity,
        location: newSession.location,
        preferredSchedule: newSession.preferredSchedule,
        daysOfWeek: newSession.daysOfWeek,
        status: newSession.status,
      });
      await refreshAll();
      setIsNewSessionModalOpen(false);
      setEditingSessionId(null);
      setNewSession({ name: '', trainingId: '', startDate: '', endDate: '', capacity: 15, status: 'draft', location: '', preferredSchedule: '', daysOfWeek: [] });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('sessions_manager.errors.save'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddStudent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedSession || !selectedStudentId) {
      return;
    }

    const training = trainings.find((item) => item.id === selectedSession.trainingId);
    const student = students.find((item) => item.id === selectedStudentId);

    setIsSubmitting(true);
    setActionError(null);
    try {
      const createdEnrollment = await saveEnrollment({
        studentId: selectedStudentId,
        trainingId: selectedSession.trainingId,
        sessionId: selectedSession.id,
        centerId: user.centerId || undefined,
        registrationFee: (training?.registrationFee || 0) > 0 ? (training?.registrationFee || 0) : 15000,
        tuitionFee: training?.tuitionFee || 0,
        discountAmount: 0,
        status: 'enrolled',
      });
      await refreshAll();
      setSelectedStudentId('');
      setIsAddStudentModalOpen(false);
      setEnrollmentSuccess({
        studentId: selectedStudentId,
        studentName: createdEnrollment.studentName || student?.fullName || t('sessions_manager.table.student'),
        studentCode: createdEnrollment.studentCode || student?.studentCode || 'Auto-genere',
        sessionName: selectedSession.name,
        trainingTitle: training?.title || selectedSession.trainingTitle || t('common.labels.formation'),
        registrationFee: (training?.registrationFee || 0) > 0 ? (training?.registrationFee || 0) : 15000,
        tuitionFee: training?.tuitionFee || 0,
        accountEmail: student?.email || undefined,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('sessions_manager.errors.enroll'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateStudentPassword = async () => {
    if (!enrollmentSuccess?.studentId) {
      return;
    }
    setProvisioningPassword(true);
    setActionError(null);
    try {
      const account = await provisionStudentAccount({ studentId: enrollmentSuccess.studentId });
      setEnrollmentSuccess((prev) =>
        prev
          ? {
              ...prev,
              generatedPassword: account.password,
              accountEmail: account.email || prev.accountEmail,
            }
          : prev
      );
      await studentsState.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('sessions_manager.errors.password'));
    } finally {
      setProvisioningPassword(false);
    }
  };

  const handleRemoveEnrollment = async (enrollmentId: string) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await deleteEnrollment(enrollmentId);
      await refreshAll();
      setPendingRemoval(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('sessions_manager.errors.remove'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (session: any) => {
    setEditingSessionId(session.id);
    setNewSession({
      name: session.name,
      trainingId: session.trainingId,
      startDate: session.startDate,
      endDate: session.endDate,
      capacity: session.maxStudents,
      status: session.status,
      location: session.location || '',
      preferredSchedule: session.preferredSchedule || '',
      daysOfWeek: session.daysOfWeek || [],
    });
    setIsNewSessionModalOpen(true);
  };

  const isLoading = sessionsState.loading || enrollmentsState.loading || studentsState.loading || trainingsState.loading;
  const globalError = sessionsState.error || enrollmentsState.error || studentsState.error || trainingsState.error || actionError;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('sessions_manager.title')}</h2>
              {selectedSession && isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditModal(selectedSession)}
                  className="rounded-xl border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50"
                >
                  <Pencil size={14} className="mr-2" />
                  {t('sessions_manager.actions.edit')}
                </Button>
              )}
            </div>
            <p className="font-medium text-slate-500">{t('sessions_manager.subtitle')}</p>
        </div>
        {isAdmin && (
          <Button
            onClick={() => setIsNewSessionModalOpen(true)}
            className="rounded-xl bg-[#1e40af] px-6 py-6 text-[10px] font-bold uppercase tracking-widest hover:bg-blue-900"
          >
            <Plus size={18} className="mr-2" /> {t('sessions_manager.actions.new')}
          </Button>
        )}
      </div>

      {globalError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{globalError}</div>
      ) : null}

      {isLoading ? (
        <Card className="border-slate-200">
          <CardContent className="p-8 text-sm font-medium text-slate-500">{t('sessions_manager.loading')}</CardContent>
        </Card>
      ) : null}

      {!selectedSession ? (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#1e40af]">
                  <CalendarRange size={24} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('sessions_manager.stats.active')}</p>
                  <p className="text-2xl font-black text-slate-900">{sessionsWithStudents.filter((s) => s.status === 'open' || s.status === 'ongoing').length}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Users size={24} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('sessions_manager.stats.enrolled')}</p>
                  <p className="text-2xl font-black text-slate-900">{totalStudents}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Calendar size={24} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('sessions_manager.stats.capacity')}</p>
                  <p className="text-2xl font-black text-slate-900">{totalCapacity > 0 ? Math.round((totalStudents / totalCapacity) * 100) : 0}%</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input
              type="text"
              placeholder={t('sessions_manager.search_placeholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-4 text-sm shadow-sm transition-all focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredSessions.map((session) => {
              const badge = toSessionBadge(session.status, t);
              return (
                <motion.div key={session.id} whileHover={{ y: -4 }} onClick={() => setSelectedSessionId(session.id)} className="cursor-pointer">
                  <Card className="flex h-full flex-col border-slate-200 shadow-sm transition-all hover:border-[#1e40af]">
                    <CardHeader className="p-6 pb-2">
                      <div className="mb-4 flex items-center justify-between">
                        <span className={cn('rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest', badge.className)}>{badge.label}</span>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#1e40af]"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(session);
                            }}
                          >
                            <Pencil size={14} />
                          </Button>
                        )}
                      </div>
                      <CardTitle className="mb-1 text-lg font-black leading-tight text-slate-900">{session.name}</CardTitle>
                      <CardDescription className="text-xs font-bold uppercase tracking-tighter text-[#1e40af]">{session.trainingTitle || t('common.labels.formation')}</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 pt-4">
                      <div className="space-y-2 text-xs">
                        <p className="font-bold text-slate-600">{formatDate(session.startDate, i18n.language)} - {formatDate(session.endDate, i18n.language)}</p>
                        <p className="text-slate-500">{session.studentsCount} / {session.maxStudents} {t('common.roles.student').toLowerCase()}s</p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </>
      ) : (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
          <button
            onClick={() => setSelectedSessionId(null)}
            className="flex items-center gap-2 text-sm font-bold text-slate-500 transition-colors hover:text-[#1e40af]"
          >
            <ArrowLeft size={16} /> {t('sessions_manager.actions.back')}
          </button>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.6fr]">
            <Card className="overflow-hidden border-slate-200 shadow-sm">
              <div className="h-1.5 w-full bg-[#1e40af]" />
              <CardContent className="space-y-5 p-6">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#1e40af]">{t('sessions_manager.details.cohort')}</p>
                  <h3 className="mt-2 text-[34px] font-black uppercase leading-[1.05] text-slate-900">{selectedSession.name}</h3>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-3 text-slate-500">
                      <Calendar size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">{t('sessions_manager.details.start')}</span>
                    </div>
                    <span className="text-lg font-black text-slate-900">{formatDate(selectedSession.startDate, i18n.language)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-3 text-slate-500">
                      <CalendarRange size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">{t('sessions_manager.details.end')}</span>
                    </div>
                    <span className="text-lg font-black text-slate-900">{formatDate(selectedSession.endDate, i18n.language)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
                    <div className="flex items-center gap-3 text-[#1e40af]">
                      <Users size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">{t('sessions_manager.details.places')}</span>
                    </div>
                    <span className="text-lg font-black text-[#1e40af]">
                      {(sessionDetailEnrollments.length || selectedSession.studentsCount)} / {selectedSession.maxStudents}
                    </span>
                  </div>

                  {selectedSession.preferredSchedule && (
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <div className="flex items-center gap-3 text-slate-500">
                        <Clock size={16} />
                        <span className="text-xs font-black uppercase tracking-widest">{t('sessions_manager.details.schedule')}</span>
                      </div>
                      <span className="text-sm font-black text-slate-900">{selectedSession.preferredSchedule}</span>
                    </div>
                  )}

                  {selectedSession.daysOfWeek && selectedSession.daysOfWeek.length > 0 && (
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <div className="flex items-center gap-3 text-slate-500">
                        <Calendar size={16} />
                        <span className="text-xs font-black uppercase tracking-widest">{t('sessions_manager.details.days')}</span>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1">
                        {selectedSession.daysOfWeek.map((dayId: string) => (
                          <span key={dayId} className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                            {DAYS_OF_WEEK.find(d => d.id === dayId)?.label.substring(0, 3)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.22em] text-slate-400">{t('sessions_manager.details.program')}</p>
                  <div className="mt-3 rounded-2xl bg-[#0b1436] p-4 text-white">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-200">{t('sessions_manager.details.training')}</p>
                    <p className="mt-1 text-lg font-black leading-tight">{selectedSession.trainingTitle || t('common.labels.formation')}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="text-4xl font-black leading-none text-slate-900">{t('sessions_manager.details.enrollment_list')}</CardTitle>
                  <CardDescription className="mt-2 text-sm font-bold text-slate-500">
                    {t('sessions_manager.details.enrollment_summary', { count: sessionDetailEnrollments.length || selectedSession.studentsCount, max: selectedSession.maxStudents })}
                  </CardDescription>
                </div>
                {isAdmin && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={openAllStudentCards} className="rounded-xl border-[#1e40af] text-[#1e40af] text-[10px] font-bold uppercase tracking-widest hover:bg-blue-50">
                      IMPRIMER LES CARTES
                    </Button>
                    <Button onClick={() => setIsAddStudentModalOpen(true)} className="rounded-xl bg-emerald-600 text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700">
                      <UserPlus size={16} className="mr-2" /> {t('sessions_manager.actions.add_student')}
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50">
                      <tr className="border-b border-slate-100">
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.table.student')}</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.table.id')}</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.table.date')}</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.table.status')}</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.table.action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {sessionDetailEnrollments.map((enrollment) => (
                        <tr key={enrollment.id}>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-black text-slate-600">
                                {String(enrollment.studentName || 'E')
                                  .split(' ')
                                  .slice(0, 2)
                                  .map((part: string) => part[0] || '')
                                  .join('')
                                  .toUpperCase()}
                              </div>
                              <button
                                type="button"
                                onClick={() => openStudentCard(enrollment)}
                                className="text-left transition hover:opacity-80"
                              >
                                <p className="text-base font-black text-slate-900">{enrollment.studentName || t('common.roles.student')}</p>
                                <p className="text-xs text-slate-500">{enrollment.studentEmail || '-'}</p>
                              </button>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-black text-slate-700">
                              {enrollment.studentCode || '-'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm font-semibold text-slate-700">{formatDate(enrollment.enrollmentDate, i18n.language)}</td>
                          <td className="px-6 py-4">
                            {(() => {
                              const payment = String(enrollment.paymentStatus || '').toLowerCase();
                              const statusClass =
                                payment === 'paid'
                                  ? 'bg-emerald-500'
                                  : payment === 'partial'
                                    ? 'bg-amber-500'
                                    : 'bg-red-500';
                              const statusLabel =
                                payment === 'paid'
                                  ? t('sessions_manager.table.payment_status.paid')
                                  : payment === 'partial'
                                    ? t('sessions_manager.table.payment_status.partial')
                                    : t('sessions_manager.table.payment_status.pending');
                              return (
                                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
                                  <span className={cn('h-2.5 w-2.5 rounded-full', statusClass)} />
                                  {statusLabel}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="outline"
                                className="text-[10px] font-bold uppercase tracking-widest text-[#1e40af]"
                                onClick={() => openStudentCard(enrollment)}
                              >
                                <IdCard size={14} className="mr-2" />
                                Carte
                              </Button>
                              {isAdmin && (() => {
                                const lockedByRegistrationPayment = isRegistrationFeePaid(enrollment);
                                return (
                                  <Button
                                    variant="outline"
                                    className={cn(
                                      'text-[10px] font-bold uppercase tracking-widest',
                                      lockedByRegistrationPayment
                                        ? 'cursor-not-allowed border-slate-200 text-slate-400'
                                        : 'text-red-600'
                                    )}
                                    title={
                                      lockedByRegistrationPayment
                                        ? t('sessions_manager.actions.remove_hint')
                                        : t('sessions_manager.actions.remove_confirm')
                                    }
                                    onClick={() => {
                                      if (lockedByRegistrationPayment) {
                                        return;
                                      }
                                      setPendingRemoval({
                                        enrollmentId: enrollment.id,
                                        studentName: enrollment.studentName || t('common.roles.student'),
                                        sessionName: selectedSession.name,
                                      });
                                    }}
                                    disabled={isSubmitting || lockedByRegistrationPayment}
                                  >
                                    <Trash2 size={14} className="mr-2" />
                                    {lockedByRegistrationPayment ? t('sessions_manager.actions.remove_blocked') : t('sessions_manager.actions.remove')}
                                  </Button>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!loadingRoster && sessionDetailEnrollments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">{t('sessions_manager.table.no_students')}</td>
                        </tr>
                      ) : null}
                      {loadingRoster ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">{t('sessions.loading_cohort')}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {isNewSessionModalOpen ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsNewSessionModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between bg-[#1e40af] p-8 text-white">
                <div>
                  <h3 className="text-2xl font-black">{editingSessionId ? t('sessions_manager.modals.session.edit_title') : t('sessions_manager.modals.session.new_title')}</h3>
                  <p className="text-sm opacity-80">{t('sessions_manager.modals.session.subtitle')}</p>
                </div>
                <button
                  onClick={() => {
                    setIsNewSessionModalOpen(false);
                    setEditingSessionId(null);
                    setNewSession({ name: '', trainingId: '', startDate: '', endDate: '', capacity: 15, status: 'draft', location: '', preferredSchedule: '', daysOfWeek: [] });
                  }}
                  className="rounded-full p-2 transition-colors hover:bg-white/10"
                >
                  <X size={24} />
                </button>
              </div>
              <form onSubmit={handleCreateSession} className="space-y-6 p-8">
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.name')}</label>
                    <input required type="text" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.name} onChange={(event) => setNewSession({ ...newSession, name: event.target.value })} />
                  </div>
                  <div>
                    <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.training')}</label>
                    <select required className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.trainingId} onChange={(event) => setNewSession({ ...newSession, trainingId: event.target.value })}>
                      <option value="">{t('sessions_manager.modals.session.training_placeholder')}</option>
                      {trainings.map((training) => (
                        <option key={training.id} value={training.id}>{training.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.start')}</label>
                      <input required type="date" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.startDate} onChange={(event) => setNewSession({ ...newSession, startDate: event.target.value })} />
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.end')}</label>
                      <input required type="date" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.endDate} onChange={(event) => setNewSession({ ...newSession, endDate: event.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.capacity')}</label>
                      <input required min={1} type="number" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.capacity} onChange={(event) => setNewSession({ ...newSession, capacity: parseInt(event.target.value, 10) || 1 })} />
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.status')}</label>
                      <select className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.status} onChange={(event) => setNewSession({ ...newSession, status: event.target.value as any })}>
                        <option value="draft">{t('defenses.filters.draft')}</option>
                        <option value="open">{t('sessions_manager.badges.ongoing')}</option>
                        <option value="ongoing">{t('sessions_manager.badges.ongoing')}</option>
                        <option value="completed">{t('sessions_manager.badges.completed')}</option>
                        <option value="cancelled">{t('sessions_manager.badges.cancelled')}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.schedule')}</label>
                    <select className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" value={newSession.preferredSchedule} onChange={(event) => setNewSession({ ...newSession, preferredSchedule: event.target.value })}>
                      <option value="">{t('sessions_manager.modals.session.schedule_placeholder')}</option>
                      <option value="COURS DU JOUR (09H30 - 11H30)">COURS DU JOUR (09H30 - 11H30)</option>
                      <option value="COURS DU SOIR (17H30 - 20H30)">COURS DU SOIR (17H30 - 20H30)</option>
                      <option value="SUIVRE EN LIGNE">SUIVRE EN LIGNE</option>
                      <option value="FORMATION A DOMICILE">FORMATION A DOMICILE</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-3 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.session.days')}</label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const isSelected = newSession.daysOfWeek.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() => {
                              const updated = isSelected
                                ? newSession.daysOfWeek.filter((d) => d !== day.id)
                                : [...newSession.daysOfWeek, day.id];
                              setNewSession({ ...newSession, daysOfWeek: updated });
                            }}
                            className={cn(
                              'rounded-xl border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-all',
                              isSelected
                                ? 'border-[#1e40af] bg-[#1e40af] text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                            )}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    onClick={() => {
                      setIsNewSessionModalOpen(false);
                      setEditingSessionId(null);
                      setNewSession({ name: '', trainingId: '', startDate: '', endDate: '', capacity: 15, status: 'draft', location: '', preferredSchedule: '', daysOfWeek: [] });
                    }}
                    variant="outline"
                    className="flex-1 rounded-xl text-[10px] font-bold uppercase tracking-widest"
                  >
                    {t('common.actions.cancel')}
                  </Button>
                  <Button type="submit" disabled={isSubmitting} className="flex-1 rounded-xl bg-[#1e40af] text-[10px] font-bold uppercase tracking-widest hover:bg-blue-900">
                    {editingSessionId ? t('sessions_manager.actions.save') : t('sessions_manager.actions.confirm')}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <StudentIdentityCardModal
        open={Boolean(selectedStudentCard)}
        data={selectedStudentCard}
        onClose={() => setSelectedStudentCard(null)}
      />

      <AnimatePresence>
        {isAddStudentModalOpen && selectedSession ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAddStudentModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between bg-emerald-600 p-8 text-white">
                <div>
                  <h3 className="text-2xl font-black">{t('sessions_manager.modals.add_student.title')}</h3>
                  <p className="text-sm opacity-80">{t('sessions_manager.modals.add_student.subtitle')}</p>
                </div>
                <button onClick={() => setIsAddStudentModalOpen(false)} className="rounded-full p-2 transition-colors hover:bg-white/10">
                  <X size={24} />
                </button>
              </div>
              <form onSubmit={handleAddStudent} className="space-y-6 p-8">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('sessions_manager.modals.add_student.select')}</label>
                  <select required value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <option value="">{t('sessions_manager.modals.add_student.select_placeholder')}</option>
                    {availableStudents.map((student) => (
                      <option key={student.id} value={student.id}>{student.fullName} - {student.studentCode || 'Sans code'}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-3 pt-4">
                  <Button type="button" onClick={() => setIsAddStudentModalOpen(false)} variant="outline" className="flex-1 rounded-xl text-[10px] font-bold uppercase tracking-widest">{t('common.actions.cancel')}</Button>
                  <Button type="submit" disabled={isSubmitting || !selectedStudentId} className="flex-1 rounded-xl bg-emerald-600 text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700">{t('common.actions.confirm')}</Button>
                </div>
              </form>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
