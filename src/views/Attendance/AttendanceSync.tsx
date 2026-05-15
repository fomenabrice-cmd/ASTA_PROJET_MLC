import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, UserCheck, BookCheck, Calendar, CheckCircle2, Lock, MoreVertical, Users, GraduationCap, LayoutDashboard, CalendarDays, Plus, Play, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/src/lib/utils';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import {
  fetchAttendance,
  fetchEnrollments,
  fetchProfiles,
  fetchSessions,
  fetchStaffAttendance,
  fetchTrainers,
  upsertAttendance,
  upsertStaffAttendance,
  fetchScheduledCourses,
  upsertScheduledCourse,
  generateSessionSchedule,
} from '@/src/services/astaService';
import {
  fetchTrainerPackProgram,
  submitTrainerCourseLog,
  fetchTrainerCourseLogs,
  fetchPendingTrainerCourseLogs,
  validateTrainerCourseLog,
  rejectTrainerCourseLog,
  fetchStudentProgramProgress,
} from '@/src/services/pedagogySyncService';
import { subscribeAstaDataSync } from '@/src/lib/supabase';
import type { ScheduledCourseRecord, TrainerCourseLog, StudentProgramProgress } from '@/src/types/asta';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
type AttendanceTab = 'secretary' | 'trainer' | 'student' | 'calendar';

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cn('overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm', className)}>{children}</div>
);

const Badge: React.FC<{ children: React.ReactNode; variant?: 'success' | 'warning' | 'error' | 'neutral' }> = ({ children, variant = 'neutral' }) => {
  const variants = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-100',
    error: 'bg-red-50 text-red-700 border-red-100',
    neutral: 'bg-slate-50 text-slate-700 border-slate-100',
  };
  return <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider', variants[variant])}>{children}</span>;
};

export const AttendanceSync: React.FC<{ user: any }> = ({ user }) => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<AttendanceTab>('calendar');
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [logNote, setLogNote] = useState('');
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectionModal, setShowRejectionModal] = useState<string | null>(null);

  const today = new Date().toISOString().split('T')[0];
  const isSuperadmin = user?.email?.trim?.().toLowerCase?.() === 'fomenabrice@gmail.com';
  const visibleTabs = useMemo<AttendanceTab[]>(() => {
    if (isSuperadmin || user.role === 'admin') {
      return ['calendar', 'secretary', 'trainer', 'student'];
    }
    if (user.role === 'secretary') {
      return ['secretary'];
    }
    if (user.role === 'personnel') {
      return ['trainer'];
    }
    if (user.role === 'student') {
      return ['student'];
    }
    return ['trainer'];
  }, [isSuperadmin, user.role]);

  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0]);
    }
  }, [activeTab, visibleTabs]);

  const loader = async () => {
    const [sessions, enrollments, trainers, profiles, scheduledCourses] = await Promise.all([
      fetchSessions(),
      fetchEnrollments(),
      fetchTrainers(),
      fetchProfiles(),
      fetchScheduledCourses(),
    ]);

    const targetSessionId = selectedSessionId || sessions[0]?.id;
    const targetDate = selectedCourseId 
      ? scheduledCourses.find(c => c.id === selectedCourseId)?.courseDate 
      : today;

    const [attendance, staffAttendance, packProgram, trainerLogs, pendingLogs] = await Promise.all([
      fetchAttendance(undefined, targetDate, selectedCourseId || undefined),
      fetchStaffAttendance(targetDate, selectedCourseId || undefined),
      targetSessionId ? fetchTrainerPackProgram(targetSessionId) : Promise.resolve([]),
      user.role === 'trainer' ? fetchTrainerCourseLogs(user.id, targetSessionId) : Promise.resolve([]),
      (user.role === 'admin' || user.role === 'secretary') ? fetchPendingTrainerCourseLogs() : Promise.resolve([]),
    ]);

    // If student, fetch their progress
    let studentProgress: StudentProgramProgress[] = [];
    if (user.role === 'student' && targetSessionId) {
      const myEnrollment = enrollments.find(e => e.sessionId === targetSessionId && e.studentEmail === user.email);
      if (myEnrollment) {
        studentProgress = await fetchStudentProgramProgress(myEnrollment.studentProfileId || '', targetSessionId);
      }
    }

    return { 
      sessions, 
      enrollments, 
      attendance, 
      trainers, 
      profiles, 
      staffAttendance, 
      scheduledCourses, 
      packProgram, 
      trainerLogs, 
      pendingLogs,
      studentProgress
    };
  };

  const { data, loading, error, refresh } = useAsyncData(loader);

  useEffect(() => {
    void refresh();
  }, [selectedCourseId, selectedSessionId, refresh, user.id, user.role]);

  useEffect(() => {
    const unsubscribe = subscribeAstaDataSync((reason) => {
      if (reason === 'enrollment_created' || reason === 'enrollment_deleted' || reason === 'pre_registration_approved' || reason === 'generic') {
        void refresh();
      }
    });
    return unsubscribe;
  }, [refresh]);

  useEffect(() => {
    setSelectedCourseId('');
  }, [selectedSessionId]);

  const sessions = data?.sessions || [];
  const packProgram = data?.packProgram || [];
  const trainerLogs = data?.trainerLogs || [];
  const pendingLogs = data?.pendingLogs || [];
  const studentProgress = data?.studentProgress || [];

  const activeSessions = sessions.filter((session) => session.status !== 'completed' && session.status !== 'cancelled');
  const selectedSession = activeSessions.find((session) => session.id === selectedSessionId) || activeSessions[0] || null;
  const trainingLabel = selectedSession?.trainingTitle || t('attendance.trainer_space.program_title');

  const scheduledCourses = useMemo(
    () => (selectedSession ? (data?.scheduledCourses || []).filter((c) => c.sessionId === selectedSession.id) : []),
    [data?.scheduledCourses, selectedSession]
  );

  const selectedCourse = scheduledCourses.find((c) => c.id === selectedCourseId) || scheduledCourses.find((c) => c.courseDate === today) || null;

  const visiblePendingLogs = useMemo(
    () => (
      selectedSession
        ? pendingLogs.filter((log: any) => log.sessionId === selectedSession.id)
        : pendingLogs
    ),
    [pendingLogs, selectedSession]
  );

  const sessionEnrollments = useMemo(
    () => (selectedSession ? (data?.enrollments || []).filter((enrollment) => enrollment.sessionId === selectedSession.id) : []),
    [data?.enrollments, selectedSession]
  );

  const attendanceByEnrollmentId = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    (data?.attendance || []).forEach((record) => {
      map.set(record.enrollmentId, record.status as AttendanceStatus);
    });
    return map;
  }, [data?.attendance]);

  const presentCount = sessionEnrollments.filter((enrollment) => attendanceByEnrollmentId.get(enrollment.id) === 'present').length;
  
  // Calculate progress for the student tab
  const totalChapters = packProgram.reduce((acc: number, sw: any) => acc + sw.steps.length, 0);
  const completedChapters = studentProgress.filter((p: any) => p.status === 'completed_validated').length;
  const progressPercent = totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

  const staffRoster = useMemo(() => {
    const profileStaff = (data?.profiles || [])
      .filter((profile) => profile.role === 'trainer' || profile.role === 'secretary' || profile.role === 'admin')
      .map((profile) => ({ key: `profile:${profile.id}`, profileId: profile.id, trainerId: null as string | null, name: profile.fullName || profile.email }));

    const trainerStaff = (data?.trainers || [])
      .filter((trainer) => !trainer.profileId)
      .map((trainer) => ({ key: `trainer:${trainer.id}`, profileId: null as string | null, trainerId: trainer.id, name: trainer.fullName }));

    const merged = new Map<string, { key: string; profileId: string | null; trainerId: string | null; name: string }>();
    [...profileStaff, ...trainerStaff].forEach((item) => merged.set(item.key, item));

    return Array.from(merged.values());
  }, [data?.profiles, data?.trainers]);

  const staffMap = useMemo(() => {
    const map = new Map<string, (typeof data.staffAttendance)[number]>();
    (data?.staffAttendance || []).forEach((record) => {
      if (record.profileId) {
        map.set(`profile:${record.profileId}`, record);
      } else if (record.trainerId) {
        map.set(`trainer:${record.trainerId}`, record);
      }
    });
    return map;
  }, [data?.staffAttendance]);

  const updateStaff = async (
    rosterItem: { profileId: string | null; trainerId: string | null },
    updates: Partial<{ status: AttendanceStatus; arrivalTime: string; departureTime: string; observations: string }>
  ) => {
    try {
      setActionError(null);
      await upsertStaffAttendance({
        attendanceDate: selectedCourse?.courseDate || today,
        courseId: selectedCourse?.id,
        profileId: rosterItem.profileId,
        trainerId: rosterItem.trainerId,
        status: updates.status,
        arrivalTime: updates.arrivalTime,
        departureTime: updates.departureTime,
        observations: updates.observations,
      });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur pointage personnel.');
    }
  };

  const updateStudentAttendance = async (enrollmentId: string, isPresent: boolean) => {
    if (!selectedSession) {
      return;
    }
    try {
      setActionError(null);
      await upsertAttendance({
        enrollmentId,
        sessionId: selectedSession.id,
        courseId: selectedCourse?.id,
        attendanceDate: selectedCourse?.courseDate || today,
        status: isPresent ? 'present' : 'absent',
      });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur presence eleve.');
    }
  };

  const handleGenerateSchedule = async () => {
    if (!selectedSession) return;
    try {
      setIsGenerating(true);
      setActionError(null);
      await generateSessionSchedule(selectedSession.id);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur generation calendrier.');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateCourseStatus = async (courseId: string, status: ScheduledCourseRecord['status'], actualTimes?: { start?: string; end?: string }) => {
    try {
      setActionError(null);
      await upsertScheduledCourse({
        id: courseId,
        status,
        actualStartTime: actualTimes?.start,
        actualEndTime: actualTimes?.end,
      });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur mise a jour cours.');
    }
  };

  const handleToggleChapter = (chapterId: string) => {
    setSelectedChapters(prev => 
      prev.includes(chapterId) 
        ? prev.filter(id => id !== chapterId) 
        : [...prev, chapterId]
    );
  };

  const handleSubmitLog = async () => {
    if (!selectedSession || selectedChapters.length === 0) return;
    
    try {
      setIsSubmittingLog(true);
      setActionError(null);

      const chaptersToSubmit = [];
      for (const sw of packProgram) {
        for (const step of sw.steps) {
          if (selectedChapters.includes(step.id)) {
            chaptersToSubmit.push({
              softwareId: sw.id,
              softwareName: sw.name,
              chapterId: step.id,
              chapterTitle: step.title
            });
          }
        }
      }

      await submitTrainerCourseLog({
        sessionId: selectedSession.id,
        packId: selectedSession.trainingId,
        trainerId: user.id,
        courseDate: logDate,
        generalNote: logNote,
        selectedChapters: chaptersToSubmit
      });

      setSelectedChapters([]);
      setLogNote('');
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la soumission.');
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleValidateLog = async (logId: string) => {
    try {
      setActionError(null);
      await validateTrainerCourseLog(logId, user.id);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la validation.');
    }
  };

  const handleRejectLog = async () => {
    if (!showRejectionModal || !rejectionReason) return;
    try {
      setActionError(null);
      await rejectTrainerCourseLog(showRejectionModal, user.id, rejectionReason);
      setShowRejectionModal(null);
      setRejectionReason('');
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors du rejet.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900">
            <BookCheck className="text-[#1e40af]" size={32} />
            {t('attendance.header.title')}
          </h1>
          <p className="mt-1 font-medium text-slate-500">{t('attendance.header.subtitle')}</p>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {visibleTabs.includes('calendar') ? (
            <button onClick={() => setActiveTab('calendar')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'calendar' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <CalendarDays size={14} /> {t('attendance.tabs.calendar')}
            </button>
          ) : null}
          {visibleTabs.includes('secretary') ? (
            <button onClick={() => setActiveTab('secretary')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'secretary' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <Users size={14} /> {t('attendance.tabs.secretary')}
            </button>
          ) : null}
          {visibleTabs.includes('trainer') ? (
            <button onClick={() => setActiveTab('trainer')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'trainer' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <GraduationCap size={14} /> {t('attendance.tabs.trainer')}
            </button>
          ) : null}
          {visibleTabs.includes('student') ? (
            <button onClick={() => setActiveTab('student')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'student' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <LayoutDashboard size={14} /> {t('attendance.tabs.student')}
            </button>
          ) : null}
        </div>
      </div>

      {error || actionError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || actionError}</div>
      ) : null}

      {loading ? <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t('attendance.loading_sync')}</div> : null}

      <AnimatePresence mode="wait">
        {activeTab === 'calendar' ? (
          <motion.div key="calendar" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-1">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Users size={20} className="text-[#1e40af]" /> {t('attendance.sessions.title')}</h2>
                {activeSessions.map((session) => (
                  <div key={session.id} onClick={() => setSelectedSessionId(session.id)} className={cn('cursor-pointer space-y-3 rounded-2xl border p-4', selectedSession?.id === session.id ? 'border-blue-100 bg-blue-50' : 'border-slate-200 bg-white')}>
                    <div className="flex items-center justify-between">
                      <Badge variant={session.status === 'ongoing' ? 'success' : 'neutral'}>{session.status === 'ongoing' ? t('common.status.ongoing') : t('common.status.upcoming')}</Badge>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-blue-600">{formatDate(session.startDate, i18n.language)}</span>
                    </div>
                    <h3 className="font-black leading-tight text-slate-900">{session.name}</h3>
                    <p className="text-xs font-bold text-blue-700">{t('attendance.sessions.pack_label')} {session.trainingTitle || t('courses.category_training')}</p>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><CalendarDays size={20} className="text-[#1e40af]" /> {t('attendance.calendar.title')}</h2>
                  {selectedSession && scheduledCourses.length === 0 && (
                    <button
                      onClick={handleGenerateSchedule}
                      disabled={isGenerating}
                      className="flex items-center gap-2 rounded-xl bg-[#1e40af] px-4 py-2 text-xs font-bold text-white transition-all hover:bg-blue-700 disabled:opacity-50"
                    >
                      {isGenerating ? t('attendance.calendar.generating') : <><Plus size={14} /> {t('attendance.calendar.generate_btn')}</>}
                    </button>
                  )}
                </div>

                {scheduledCourses.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {scheduledCourses.map((course) => (
                      <Card key={course.id} className={cn('p-4 transition-all hover:border-blue-200', course.courseDate === today ? 'border-blue-200 bg-blue-50/30' : '')}>
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black text-slate-900">{formatDate(course.courseDate, i18n.language)}</span>
                              {course.courseDate === today && <Badge variant="success">{t('attendance.calendar.today')}</Badge>}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                              <Clock size={12} /> {course.startTime} - {course.endTime}
                            </div>
                          </div>
                          <Badge variant={course.status === 'completed' ? 'success' : course.status === 'cancelled' ? 'error' : 'neutral'}>
                            {t(`common.status.${course.status}`)}
                          </Badge>
                        </div>
                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600">
                              {course.trainerName?.charAt(0) || '?'}
                            </div>
                            <span className="text-xs font-medium text-slate-600">{course.trainerName || t('attendance.students.no_courses_yet').replace('.', '')}</span>
                          </div>
                          <button
                            onClick={() => {
                              setSelectedCourseId(course.id);
                              setActiveTab('secretary');
                            }}
                            className="text-[10px] font-black uppercase tracking-widest text-[#1e40af] hover:underline"
                          >
                            {t('attendance.calendar.view_attendance')}
                          </button>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
                    <Calendar size={48} className="mb-4 text-slate-300" />
                    <p className="max-w-xs text-sm font-medium text-slate-500">
                      {t('attendance.calendar.no_courses')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : null}

        {activeTab === 'secretary' ? (
          <motion.div key="secretary" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
            <Card className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                    Session de validation
                  </p>
                  <h2 className="text-lg font-black text-slate-900">
                    {selectedSession ? selectedSession.name : 'Choisissez une session'}
                  </h2>
                  <p className="text-sm font-medium text-slate-500">
                    La secretaire choisit ici la cohorte sur laquelle elle valide les presences et les cours soumis.
                  </p>
                </div>
                <div className="w-full md:w-[420px]">
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Session concernee
                  </label>
                  <select
                    value={selectedSession?.id || ''}
                    onChange={(event) => setSelectedSessionId(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                  >
                    {activeSessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.name} - {session.trainingTitle || 'Formation'} - {formatDate(session.startDate, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            {/* Validation Queue */}
            {(user.role === 'admin' || user.role === 'secretary') && visiblePendingLogs.length > 0 && (
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <CheckCircle2 size={20} className="text-amber-500" /> 
                  {t('attendance.validation.title')} ({visiblePendingLogs.length})
                </h2>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {visiblePendingLogs.map((log: any) => (
                    <Card key={log.id} className="border-amber-100 bg-amber-50/30 p-5">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">{t('attendance.validation.submitted_by', { name: log.trainerName })}</p>
                          <h3 className="font-black text-slate-900">{log.sessionName} - {log.packTitle}</h3>
                          <p className="text-xs font-bold text-slate-500">{t('attendance.validation.course_date', { date: formatDate(log.course_date, i18n.language) })}</p>
                        </div>
                        <Badge variant="warning">{t('common.status.scheduled')}</Badge>
                      </div>
                      
                      <div className="mt-4 space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('attendance.validation.chapters_dispensed')}</p>
                        <div className="flex flex-wrap gap-2">
                          {log.items?.map((item: any) => (
                            <span key={item.id} className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-600 border border-slate-100">
                              {item.software_name_snapshot}: {item.chapter_title_snapshot}
                            </span>
                          ))}
                        </div>
                      </div>

                      {log.general_note && (
                        <div className="mt-3 rounded-lg bg-white/50 p-2 text-xs italic text-slate-600 border border-slate-100">
                          "{log.general_note}"
                        </div>
                      )}

                      <div className="mt-5 flex items-center justify-end gap-3 border-t border-amber-100 pt-4">
                        <button 
                          onClick={() => setShowRejectionModal(log.id)}
                          className="rounded-xl px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition-all"
                        >
                          {t('attendance.validation.btn_reject')}
                        </button>
                        <button 
                          onClick={() => handleValidateLog(log.id)}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-all"
                        >
                          {t('attendance.validation.btn_validate')}
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {(user.role === 'admin' || user.role === 'secretary') && selectedSession && visiblePendingLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-6 text-sm font-medium text-slate-500">
                Aucun cours en attente de validation pour la session <span className="font-bold text-slate-700">{selectedSession.name}</span>.
              </div>
            ) : null}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Clock size={20} className="text-[#1e40af]" /> {t('attendance.staff.title')}</h2>
                <div className="flex items-center gap-3">
                  {selectedSession && (
                    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700">
                      <Users size={14} /> {selectedSession.name}
                    </div>
                  )}
                  {selectedCourse && (
                    <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                      <Calendar size={14} /> {t('attendance.staff.course_from', { date: formatDate(selectedCourse.courseDate, i18n.language) })}
                    </div>
                  )}
                  <Badge variant="neutral">{formatDate(today, i18n.language)}</Badge>
                </div>
              </div>
              <Card>
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-bottom border-slate-200 bg-slate-50">
                      <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.staff')}</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.status')}</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.arrival')}</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.departure')}</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.observations')}</th>
                      <th className="px-6 py-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.staff.table.action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffRoster.map((item) => {
                      const record = staffMap.get(item.key);
                      const status = (record?.status || 'present') as AttendanceStatus;
                      return (
                        <tr key={item.key} className="transition-colors hover:bg-slate-50/50">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold uppercase text-slate-600">
                                {item.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                              </div>
                              <span className="text-sm font-bold text-slate-900">{item.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <select
                              value={status}
                              onChange={(event) => void updateStaff(item, { status: event.target.value as AttendanceStatus })}
                              className={cn('rounded-lg border px-2 py-1 text-[10px] font-bold uppercase tracking-wider outline-none', status === 'present' ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : status === 'late' ? 'border-amber-100 bg-amber-50 text-amber-700' : 'border-red-100 bg-red-50 text-red-700')}
                            >
                              <option value="present">{t('common.status.present')}</option>
                              <option value="late">{t('common.status.late')}</option>
                              <option value="absent">{t('common.status.absent')}</option>
                              <option value="excused">{t('common.status.excused')}</option>
                            </select>
                          </td>
                          <td className="px-6 py-4">
                            <input type="time" value={record?.arrivalTime || ''} onChange={(event) => void updateStaff(item, { arrivalTime: event.target.value })} className="bg-transparent text-sm font-medium text-slate-600 outline-none" />
                          </td>
                          <td className="px-6 py-4">
                            <input type="time" value={record?.departureTime || ''} onChange={(event) => void updateStaff(item, { departureTime: event.target.value })} className="bg-transparent text-sm font-medium text-slate-600 outline-none" />
                          </td>
                          <td className="px-6 py-4">
                            <input type="text" value={record?.observations || ''} placeholder={t('attendance.staff.placeholders.note')} onChange={(event) => void updateStaff(item, { observations: event.target.value })} className="w-full bg-transparent text-sm font-medium italic text-slate-500 outline-none" />
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button className="p-2 text-slate-400 hover:text-slate-600"><MoreVertical size={16} /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><UserCheck size={20} className="text-[#1e40af]" /> {t('attendance.students.title')}</h2>
                {selectedCourse && (
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">{t('attendance.students.course_state')}</span>
                      <select
                        value={selectedCourse.status}
                        onChange={(e) => updateCourseStatus(selectedCourse.id, e.target.value as any)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold outline-none"
                      >
                        <option value="scheduled">{t('common.status.scheduled')}</option>
                        <option value="completed">{t('common.status.completed')}</option>
                        <option value="cancelled">{t('common.status.cancelled')}</option>
                        <option value="absent_trainer">{t('common.status.absent_trainer')}</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
              {selectedSession ? (
                <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Session active</p>
                    <p className="text-sm font-bold text-slate-900">{selectedSession.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Inscrits</p>
                    <p className="text-sm font-bold text-slate-900">{sessionEnrollments.length}</p>
                  </div>
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-4 lg:col-span-1">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-500">{t('attendance.students.select_course')}</h3>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                      {scheduledCourses.length > 0 ? (
                        scheduledCourses.map((course) => (
                          <div
                            key={course.id}
                            onClick={() => setSelectedCourseId(course.id)}
                            className={cn(
                              'cursor-pointer rounded-xl border p-3 transition-all',
                              selectedCourse?.id === course.id ? 'border-blue-200 bg-blue-50' : 'border-slate-100 hover:border-slate-200'
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900">{formatDate(course.courseDate, i18n.language)}</span>
                              {course.courseDate === today && <Badge variant="success">{t('attendance.calendar.today')}</Badge>}
                            </div>
                            <p className="mt-1 text-[10px] font-medium text-slate-500">{course.startTime} - {course.endTime}</p>
                          </div>
                        ))
                      ) : (
                        <div className="py-4 text-center">
                          <p className="text-xs font-medium text-slate-400 italic">{t('attendance.students.no_courses_yet')}</p>
                          <button onClick={() => setActiveTab('calendar')} className="mt-2 text-[10px] font-black text-[#1e40af] uppercase hover:underline">
                            {t('attendance.students.go_to_calendar')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-2">
                  <Card>
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('attendance.students.list_title')}</span>
                        {selectedCourse && <p className="text-[10px] font-bold text-blue-600 mt-0.5">{t('attendance.staff.course_from', { date: formatDate(selectedCourse.courseDate, i18n.language) })}</p>}
                      </div>
                      <span className="text-[10px] font-bold uppercase text-emerald-600">{t('attendance.students.summary', { present: presentCount, total: sessionEnrollments.length })}</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {sessionEnrollments.map((enrollment) => {
                        const isPresent = attendanceByEnrollmentId.get(enrollment.id) === 'present';
                        const blocked = enrollment.paymentStatus === 'unpaid';

                        return (
                          <div key={enrollment.id} className={cn('flex items-center justify-between p-4 transition-colors', blocked ? 'bg-slate-50/60 opacity-70' : 'hover:bg-slate-50')}>
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-bold uppercase text-slate-600">
                                {(enrollment.studentName || 'E').split(' ').map((name) => name[0]).join('').slice(0, 2)}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-slate-900">{enrollment.studentName || 'Eleve'}</p>
                                <p className="text-xs text-slate-500">{enrollment.studentEmail || 'Email non renseigne'}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              {blocked ? (
                                <div className="flex items-center gap-1 text-red-500">
                                  <Lock size={14} />
                                  <span className="text-[10px] font-black uppercase tracking-widest">Bloque</span>
                                </div>
                              ) : (
                                <>
                                  <span className={cn('text-[10px] font-black uppercase tracking-widest', isPresent ? 'text-emerald-600' : 'text-red-500')}>
                                    {isPresent ? t('common.status.present') : t('common.status.absent')}
                                  </span>
                                  <button
                                    onClick={() => void updateStudentAttendance(enrollment.id, !isPresent)}
                                    className={cn('flex h-6 w-12 items-center rounded-full p-1 transition-all', isPresent ? 'justify-end bg-emerald-500' : 'justify-start bg-slate-200')}
                                  >
                                    <div className="h-4 w-4 rounded-full bg-white shadow-sm" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {sessionEnrollments.length === 0 ? (
                        <div className="p-8 text-center text-sm text-slate-500">{t('attendance.students.no_students')}</div>
                      ) : null}
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {activeTab === 'trainer' ? (
          <motion.div key="trainer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
            {!selectedSession ? (
              <Card className="p-12 text-center">
                <AlertCircle size={48} className="mx-auto mb-4 text-amber-500" />
                <h3 className="text-xl font-bold text-slate-900">{t('attendance.trainer_space.title').split(':')[0]}</h3>
                <p className="mt-2 text-slate-500">
                  {t('attendance.trainer_space.description').split('.')[0]}.
                </p>
                <button onClick={() => setActiveTab('calendar')} className="mt-6 rounded-xl bg-[#1e40af] px-6 py-2 text-sm font-bold text-white">
                  {t('attendance.students.go_to_calendar')}
                </button>
              </Card>
            ) : (
              <>
                <Card className="border-0 bg-[#1e40af] text-white">
                  <div className="flex items-center justify-between gap-6 p-6 md:p-8">
                    <div className="max-w-3xl">
                      <div className="mb-3 flex items-center gap-3">
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700">
                          {t('attendance.trainer_space.badge')}
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">
                          {t('attendance.trainer_space.session_label', { name: selectedSession.name })}
                        </span>
                      </div>
                      <h3 className="mb-2 text-4xl font-black">{t('attendance.trainer_space.title', { training: trainingLabel })}</h3>
                      <p className="text-sm font-medium leading-relaxed text-blue-100">
                        {t('attendance.trainer_space.description')}
                      </p>
                    </div>
                    <div className="hidden h-28 w-28 items-center justify-center rounded-3xl bg-white/10 text-blue-100 lg:flex">
                      <GraduationCap size={56} />
                    </div>
                  </div>
                </Card>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                  {/* Submission Form */}
                  <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-black uppercase tracking-[0.2em] text-slate-500">{t('attendance.trainer_space.program_title')}</h4>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">{t('attendance.trainer_space.chapters_selected', { count: selectedChapters.length })}</span>
                        {selectedChapters.length > 0 && (
                          <button onClick={() => setSelectedChapters([])} className="text-[10px] font-black uppercase text-red-500 hover:underline">{t('attendance.trainer_space.uncheck_all')}</button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-6">
                      {packProgram.map((sw: any) => (
                        <div key={sw.id} className="space-y-3">
                          <h5 className="flex items-center gap-2 text-sm font-black text-slate-900">
                            <div className="h-1.5 w-1.5 rounded-full bg-[#1e40af]" />
                            {sw.name}
                          </h5>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {sw.steps.map((step: any) => {
                              const isSelected = selectedChapters.includes(step.id);
                              return (
                                <button
                                  key={step.id}
                                  onClick={() => handleToggleChapter(step.id)}
                                  className={cn(
                                    'flex items-center gap-3 rounded-xl border p-3 text-left transition-all',
                                    isSelected ? 'border-blue-200 bg-blue-50' : 'border-slate-100 bg-white hover:border-slate-200'
                                  )}
                                >
                                  <div className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all', isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white')}>
                                    {isSelected && <CheckCircle2 size={12} />}
                                  </div>
                                  <span className={cn('text-xs font-bold', isSelected ? 'text-blue-900' : 'text-slate-600')}>{step.title}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                      {packProgram.length === 0 && (
                        <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-sm font-medium text-slate-400 italic">
                          {t('attendance.trainer_space.no_program')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submission Sidebar */}
                  <div className="space-y-6">
                    <Card className="p-6 space-y-6 sticky top-8">
                      <h4 className="text-sm font-black uppercase tracking-[0.2em] text-slate-500">Valider la sÃ©ance</h4>
                      
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Date du cours</label>
                          <input 
                            type="date" 
                            value={logDate}
                            onChange={(e) => setLogDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Notes / Observations</label>
                          <textarea 
                            value={logNote}
                            onChange={(e) => setLogNote(e.target.value)}
                            placeholder="Ex: Chapitre 1 termine, exercices pratiques reussis..."
                            rows={3}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <button
                          onClick={handleSubmitLog}
                          disabled={isSubmittingLog || selectedChapters.length === 0}
                          className="w-full rounded-xl bg-[#1e40af] py-3 text-sm font-black text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700 disabled:opacity-50"
                        >
                          {isSubmittingLog ? 'Enregistrement...' : 'Enregistrer les cours du jour'}
                        </button>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
                          <span>Synchronisation</span>
                          <span className="text-emerald-600">{presentCount} eleves presents</span>
                        </div>
                        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                          Seuls les eleves marques presents par la secretaire verront leur progression mise a jour.
                        </p>
                      </div>
                    </Card>

                    {/* History */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-black uppercase tracking-[0.2em] text-slate-500">Historique recent</h4>
                      <div className="space-y-3">
                        {trainerLogs.slice(0, 5).map((log: any) => (
                          <div key={log.id} className="rounded-xl border border-slate-100 bg-white p-3 space-y-2 shadow-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-slate-500">{formatDate(log.course_date)}</span>
                              <Badge variant={log.status === 'validated' ? 'success' : log.status === 'rejected' ? 'error' : 'warning'}>
                                {log.status === 'validated' ? 'Valide' : log.status === 'rejected' ? 'Rejete' : 'En attente'}
                              </Badge>
                            </div>
                            <p className="text-xs font-bold text-slate-900 line-clamp-1">
                              {log.items?.map((i: any) => i.chapter_title_snapshot).join(', ')}
                            </p>
                            {log.status === 'rejected' && log.rejection_reason && (
                              <p className="text-[10px] font-medium text-red-500 italic">Motif: {log.rejection_reason}</p>
                            )}
                          </div>
                        ))}
                        {trainerLogs.length === 0 && (
                          <p className="text-center text-xs font-medium text-slate-400 italic py-4">{t('attendance.no_recent_log')}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        ) : null}

        {activeTab === 'student' ? (
          <motion.div key="student" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
            {!selectedSession ? (
              <Card className="p-12 text-center">
                <AlertCircle size={48} className="mx-auto mb-4 text-amber-500" />
                <h3 className="text-xl font-bold text-slate-900">Aucune session active</h3>
                <p className="mt-2 text-slate-500">
                  Vous n'etes inscrit dans aucune session active pour le moment.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div className="lg:col-span-1 space-y-6">
                  <Card className="p-6 space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl font-black text-[#1e40af]">
                        {user.name?.charAt(0) || 'E'}
                      </div>
                      <div>
                        <h3 className="text-2xl font-black text-slate-900">{user.name}</h3>
                        <p className="text-sm font-bold text-slate-500">Eleve - {selectedSession.name}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Progression Globale</span>
                        <span className="text-lg font-black text-[#1e40af]">{progressPercent}%</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full bg-[#1e40af] transition-all duration-500" style={{ width: `${progressPercent}%` }} />
                      </div>
                      <p className="text-[10px] font-bold text-slate-400 text-right">{completedChapters} / {totalChapters} chapitres valides</p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4 space-y-3">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Dernier cours</h4>
                      {selectedCourse ? (
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">{formatDate(selectedCourse.courseDate)}</p>
                          <p className="text-xs font-medium text-slate-500">{selectedCourse.startTime} - {selectedCourse.endTime}</p>
                          <div className="mt-2">
                            {attendanceByEnrollmentId.get(sessionEnrollments.find(e => e.studentId === user.id)?.id || '') === 'present' ? (
                              <Badge variant="success">Present</Badge>
                            ) : (
                              <Badge variant="error">Absent</Badge>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-slate-400 italic">{t('attendance.no_course_today')}</p>
                      )}
                    </div>
                  </Card>
                </div>

                <div className="lg:col-span-2 space-y-6">
                  <h4 className="text-sm font-black uppercase tracking-[0.2em] text-slate-500">Detail du programme</h4>
                  <div className="space-y-6">
                    {packProgram.map((sw: any) => (
                      <div key={sw.id} className="space-y-3">
                        <h5 className="flex items-center gap-2 text-sm font-black text-slate-900">
                          <div className="h-1.5 w-1.5 rounded-full bg-[#1e40af]" />
                          {sw.name}
                        </h5>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {sw.steps.map((step: any) => {
                            const isCompleted = studentProgress.some((p: any) => p.chapter_id === step.id && p.status === 'completed_validated');
                            return (
                              <div
                                key={step.id}
                                className={cn(
                                  'flex items-center justify-between rounded-xl border p-4 transition-all',
                                  isCompleted ? 'border-emerald-100 bg-emerald-50/50' : 'border-slate-100 bg-white'
                                )}
                              >
                                <span className={cn('text-xs font-bold', isCompleted ? 'text-slate-900' : 'text-slate-400')}>{step.title}</span>
                                {isCompleted ? (
                                  <CheckCircle2 size={18} className="text-emerald-500" />
                                ) : (
                                  <div className="h-4 w-4 rounded-full border-2 border-slate-100" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Rejection Modal */}
      {showRejectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
            <h3 className="text-2xl font-black text-slate-900">{t('attendance.validation.btn_reject')}</h3>
            <p className="mt-2 text-sm font-medium text-slate-500">{t('attendance.validation.title')}</p>
            
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="..."
              rows={4}
              className="mt-6 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
            />

            <div className="mt-8 flex gap-3">
              <button
                onClick={() => {
                  setShowRejectionModal(null);
                  setRejectionReason('');
                }}
                className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                {t('common.close')}
              </button>
              <button
                onClick={handleRejectLog}
                disabled={!rejectionReason}
                className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white shadow-lg shadow-red-200 hover:bg-red-700 disabled:opacity-50"
              >
                {t('attendance.validation.btn_reject')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

function formatDate(date?: string, language?: string) {
  if (!date) return '-';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '-';
  
  if (language === 'en') {
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return parsed.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
