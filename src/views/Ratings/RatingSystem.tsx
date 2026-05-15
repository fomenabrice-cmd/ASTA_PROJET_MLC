import React, { useMemo, useState } from 'react';
import { Star, User, GraduationCap, LayoutDashboard, MessageSquare, TrendingUp, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '@/src/lib/utils';
import { useRatings, type Rating } from '@/src/context/RatingSupabaseContext';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { fetchProfiles, fetchStudents, fetchTrainers } from '@/src/services/astaService';
import type { User as AuthUser } from '@/src/views/Auth/types';

type RatingTab = 'admin' | 'secretary' | 'trainer' | 'student';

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

const StarRating: React.FC<{ value: number; onChange?: (value: number) => void; readonly?: boolean; size?: number }> = ({ value, onChange, readonly = false, size = 20 }) => {
  const [hover, setHover] = useState(0);

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(star)}
          onMouseEnter={() => !readonly && setHover(star)}
          onMouseLeave={() => !readonly && setHover(0)}
          className={cn('transition-all duration-200', readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110 active:scale-95')}
        >
          <Star size={size} className={cn('transition-colors duration-200', (hover || value) >= star ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-slate-200')} />
        </button>
      ))}
    </div>
  );
};

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function resolveUserName(id: string, students: any[], trainers: any[], profiles: any[], t: any) {
  const student = students.find((entry) => entry.id === id);
  if (student) return student.name;
  
  const trainer = trainers.find((entry) => entry.id === id || (entry.profileId === id));
  if (trainer) return trainer.name;
  
  const profile = profiles.find((entry) => entry.id === id);
  if (profile) return profile.fullName || profile.email;
  
  return t('ratings.cards.unknown_user');
}

function formatFeedbackDateTime(postedAt: string, locale: string = 'fr-FR') {
  const date = new Date(postedAt);
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const RatingSystem: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t, i18n } = useTranslation();
  const { ratings, addRating, getAverageRating, loading: ratingsLoading, error: ratingsError } = useRatings();
  const { data: directory, loading: directoryLoading, error: directoryError } = useAsyncData(async () => {
    const [profiles, students, trainers] = await Promise.all([
      fetchProfiles().catch(() => []),
      fetchStudents().catch(() => []),
      fetchTrainers().catch(() => []),
    ]);
    return { profiles, students, trainers };
  });
  const [activeTab, setActiveTab] = useState<RatingTab>('admin');
  const [selectedFeedback, setSelectedFeedback] = useState<Rating | null>(null);
  const [submitPopup, setSubmitPopup] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ show: boolean; type: 'to_student' | 'to_trainer'; data: any } | null>(null);
  const [alreadyRatedModal, setAlreadyRatedModal] = useState<{ show: boolean; rating: Rating | null } | null>(null);
  const isSuperadmin = user.email.trim().toLowerCase() === 'fomenabrice@gmail.com';
  
  const visibleTabs = useMemo<RatingTab[]>(() => {
    if (isSuperadmin || user.role === 'admin') {
      return ['admin', 'secretary', 'trainer', 'student'];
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

  React.useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0]);
    }
  }, [activeTab, visibleTabs]);

  const trainers = useMemo(
    () => {
      const fromProfiles = (directory?.profiles || [])
        .filter((profile) => profile.role === 'trainer')
        .map((profile) => ({
          id: profile.id,
          name: profile.fullName || profile.email || t('common.roles.trainer'),
          specialty: t('common.roles.trainer'),
          sourceType: 'trainer' as const,
        }));

      const fromTrainers = (directory?.trainers || [])
        .map((trainer) => ({
          id: trainer.profileId || trainer.id,
          name: trainer.fullName,
          specialty: trainer.specialty || t('common.roles.trainer'),
          sourceType: 'trainer' as const,
        }));

      const map = new Map<string, { id: string; name: string; specialty: string; sourceType: 'trainer' }>();
      [...fromProfiles, ...fromTrainers].forEach((entry) => map.set(entry.id, entry));
      return Array.from(map.values());
    },
    [directory?.profiles, directory?.trainers, t]
  );

  const students = useMemo(
    () =>
      (directory?.students || []).map((student) => ({
        id: student.id,
        name: student.fullName,
        software: student.profession || t('ratings.labels.training_pack'),
        sourceType: 'student' as const,
      })),
    [directory?.students]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [selectedTrainerId, setSelectedTrainerId] = useState<string>(trainers[0]?.id || '');

  const selectedStudent = students.find((student) => student.id === selectedStudentId) || students[0] || null;
  const selectedTrainer = trainers.find((trainer) => trainer.id === selectedTrainerId) || trainers[0] || null;

  const [trainerRating, setTrainerRating] = useState({ reactivity: 0, comprehension: 0, comment: '' });
  const [studentRating, setStudentRating] = useState({ quality: 0, clarity: 0, availability: 0, comment: '' });

  const hasAlreadyRatedThisMonth = (fromId: string, toId: string) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return ratings.find((r) => {
      const rDate = new Date(r.postedAt);
      return (
        r.fromId === fromId &&
        r.toId === toId &&
        rDate.getMonth() === currentMonth &&
        rDate.getFullYear() === currentYear
      );
    });
  };

  const getRemainingTime = () => {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const diff = nextMonth.getTime() - now.getTime();

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    return { days, hours, minutes };
  };

  const handleTrainerSubmit = async () => {
    if (!selectedStudent || !selectedTrainer) {
      setSubmitPopup({
        type: 'error',
        title: t('ratings.popups.save_error_title'),
        message: t('ratings.popups.save_error_message'),
      });
      return;
    }
    const trimmedComment = trainerRating.comment.trim();
    const allScoresAreZero = trainerRating.reactivity === 0 && trainerRating.comprehension === 0;
    if (allScoresAreZero && !trimmedComment) {
      setSubmitPopup({
        type: 'error',
        title: t('ratings.popups.invalid_rating_title'),
        message: t('ratings.popups.invalid_rating_message'),
      });
      return;
    }

    const existing = hasAlreadyRatedThisMonth(selectedTrainer.id, selectedStudent.id);
    if (existing) {
      setAlreadyRatedModal({ show: true, rating: existing as Rating });
      return;
    }

    setConfirmModal({
      show: true,
      type: 'to_student',
      data: {
        fromId: selectedTrainer.id,
        toId: selectedStudent.id,
        criteria: { reactivity: trainerRating.reactivity, comprehension: trainerRating.comprehension },
        comment: trimmedComment
      }
    });
  };

  const executeSubmit = async () => {
    if (!confirmModal) return;
    const { type, data } = confirmModal;
    setConfirmModal(null);
    setActionLoading(true);

    try {
      await addRating({
        ...data,
        fromType: type === 'to_student' ? 'trainer' : 'student',
        toType: type === 'to_student' ? 'student' : 'trainer',
        type: type,
      });

      if (type === 'to_student') {
        setTrainerRating({ reactivity: 0, comprehension: 0, comment: '' });
      } else {
        setStudentRating({ overall: 0, comment: '' });
      }

      setSubmitPopup({
        type: 'success',
        title: t('ratings.popups.save_success_title'),
        message: t('ratings.popups.save_success_message', { 
          name: type === 'to_student' ? selectedStudent?.name : selectedTrainer?.name 
        }),
      });
    } catch (err) {
      setSubmitPopup({
        type: 'error',
        title: t('ratings.popups.db_error_title'),
        message: err instanceof Error ? err.message : t('ratings.popups.save_error_message'),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStudentSubmit = async () => {
    if (!selectedStudent || !selectedTrainer) {
      setSubmitPopup({
        type: 'error',
        title: t('ratings.popups.save_error_title'),
        message: t('ratings.popups.save_error_message'),
      });
      return;
    }
    const trimmedComment = studentRating.comment.trim();
    const allScoresAreZero = studentRating.quality === 0 && studentRating.clarity === 0 && studentRating.availability === 0;
    if (allScoresAreZero && !trimmedComment) {
      setSubmitPopup({
        type: 'error',
        title: t('ratings.popups.invalid_rating_title'),
        message: t('ratings.popups.invalid_rating_message'),
      });
      return;
    }

    const existing = hasAlreadyRatedThisMonth(selectedStudent.id, selectedTrainer.id);
    if (existing) {
      setAlreadyRatedModal({ show: true, rating: existing as Rating });
      return;
    }

    setConfirmModal({
      show: true,
      type: 'to_trainer',
      data: {
        fromId: selectedStudent.id,
        toId: selectedTrainer.id,
        criteria: { quality: studentRating.quality, clarity: studentRating.clarity, availability: studentRating.availability },
        comment: trimmedComment
      }
    });
  };

  const [actionLoading, setActionLoading] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900">
            <Star className="fill-amber-400 text-amber-400" size={32} />
            {t('ratings.title')}
          </h1>
          <p className="mt-1 font-medium text-slate-500">{t('ratings.subtitle')}</p>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {visibleTabs.includes('admin') && (
            <button onClick={() => setActiveTab('admin')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'admin' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <LayoutDashboard size={14} /> {t('ratings.tabs.admin')}
            </button>
          )}
          {visibleTabs.includes('secretary') && (
            <button onClick={() => setActiveTab('secretary')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'secretary' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <LayoutDashboard size={14} /> {t('ratings.tabs.secretary')}
            </button>
          )}
          {visibleTabs.includes('trainer') && (
            <button onClick={() => setActiveTab('trainer')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'trainer' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <GraduationCap size={14} /> {t('ratings.tabs.trainer')}
            </button>
          )}
          {visibleTabs.includes('student') && (
            <button onClick={() => setActiveTab('student')} className={cn('flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all', activeTab === 'student' ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              <User size={14} /> {t('ratings.tabs.student')}
            </button>
          )}
        </div>
      </div>

      {ratingsError || directoryError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {ratingsError || directoryError}
        </div>
      ) : null}

      {ratingsLoading || directoryLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{t('ratings.labels.loading_data')}</div>
      ) : null}

      <AnimatePresence mode="wait">
        {activeTab === 'admin' || activeTab === 'secretary' ? (
          <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <TrendingUp size={20} className="text-emerald-500" /> {t('ratings.stats.top_trainers')}
                </h2>
                <div className="space-y-3">
                  {trainers.map((trainer) => {
                    const average = getAverageRating(trainer.id);
                    const count = ratings.filter((rating) => rating.toId === trainer.id).length;
                    return (
                      <Card key={trainer.id} className="flex items-center justify-between p-4 transition-all hover:border-emerald-200">
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700">{initials(trainer.name)}</div>
                          <div>
                            <p className="font-bold text-slate-900">{trainer.name}</p>
                            <p className="text-xs text-slate-500">{trainer.specialty}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <StarRating value={Math.round(average)} readonly size={14} />
                            <span className="text-sm font-black text-slate-900">{average.toFixed(1)}</span>
                          </div>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('ratings.stats.based_on', { count })}</p>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <TrendingUp size={20} className="text-blue-500" /> {t('ratings.stats.top_students')}
                </h2>
                <div className="space-y-3">
                  {students.map((student) => {
                    const average = getAverageRating(student.id);
                    const count = ratings.filter((rating) => rating.toId === student.id).length;
                    return (
                      <Card key={student.id} className="flex items-center justify-between p-4 transition-all hover:border-blue-200">
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700">{initials(student.name)}</div>
                          <div>
                            <p className="font-bold text-slate-900">{student.name}</p>
                            <p className="text-xs text-slate-500">{student.software}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <StarRating value={Math.round(average)} readonly size={14} />
                            <span className="text-sm font-black text-slate-900">{average.toFixed(1)}</span>
                          </div>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('ratings.stats.based_on_notes', { count })}</p>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <MessageSquare size={20} className="text-[#1e40af]" /> {t('ratings.stats.last_feedbacks')}
              </h2>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {ratings
                  .slice(-6)
                  .reverse()
                  .map((rating) => {
                    const senderName = resolveUserName(rating.fromId, students, trainers, directory?.profiles || [], t);
                    const receiverName = resolveUserName(rating.toId, students, trainers, directory?.profiles || [], t);
                    return (
                      <Card key={rating.id} className="space-y-4 p-5 transition-all hover:border-[#1e40af]/40 hover:shadow-md">
                        <div className="flex items-center justify-between">
                          <Badge variant={rating.type === 'to_student' ? 'neutral' : 'success'}>{rating.type === 'to_student' ? t('ratings.cards.student_note') : t('ratings.cards.trainer_review')}</Badge>
                          <span className="text-[10px] font-bold uppercase text-slate-400">{formatFeedbackDateTime(rating.postedAt, i18n.language === 'en' ? 'en-US' : 'fr-FR')}</span>
                        </div>
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <p className="mb-2 text-xs font-black text-slate-900">{senderName} {'->'} {receiverName}</p>
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.sent_by')}</p>
                          <p className="text-sm font-bold text-slate-900">{senderName}</p>
                          <p className="mt-2 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.received_by')}</p>
                          <p className="text-sm font-bold text-slate-900">{receiverName}</p>
                        </div>
                        <p className="text-sm italic leading-relaxed text-slate-600">"{rating.comment || t('messages.details.no_messages').split(' ')[0] + ' ' + t('ratings.modals.comment').toLowerCase()}"</p>
                        <div className="border-t border-slate-100 pt-4">
                          <StarRating value={Math.round(getAverageRating(rating.toId))} readonly size={12} />
                        </div>
                        <button onClick={() => setSelectedFeedback(rating)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition-all hover:border-[#1e40af] hover:text-[#1e40af]">
                          {t('ratings.cards.view_details')}
                        </button>
                      </Card>
                    );
                  })}
              </div>
            </div>
          </motion.div>
        ) : null}

        {activeTab === 'trainer' ? (
          <motion.div key="trainer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mx-auto max-w-4xl space-y-8">
            <div className="relative overflow-hidden rounded-[2rem] bg-[#1e40af] p-8 text-white">
              <div className="relative z-10 space-y-2">
                <h2 className="text-3xl font-black tracking-tight">{t('ratings.trainer_space.title')}</h2>
                <p className="font-medium text-blue-100 opacity-80">{t('ratings.trainer_space.subtitle')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="space-y-4 md:col-span-1">
                <label className="block text-sm font-black text-slate-700">{t('ratings.trainer_space.current_trainer')}</label>
                <select value={selectedTrainer?.id || ''} onChange={(event) => setSelectedTrainerId(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm">
                  {trainers.map((trainer) => (
                    <option key={trainer.id} value={trainer.id}>
                      {trainer.name}
                    </option>
                  ))}
                </select>
                <h3 className="pl-2 text-sm font-black uppercase tracking-widest text-slate-500">{t('ratings.trainer_space.select_student')}</h3>
                <div className="space-y-2">
                  {students.map((student) => (
                    <button key={student.id} onClick={() => setSelectedStudentId(student.id)} className={cn('flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-all', selectedStudent?.id === student.id ? 'border-[#1e40af] bg-white shadow-md' : 'border-transparent bg-slate-50 hover:border-slate-200 hover:bg-white')}>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700">{initials(student.name)}</div>
                      <div>
                        <p className="font-bold text-slate-900">{student.name}</p>
                        <p className="text-[10px] font-bold uppercase text-slate-400">{student.software}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <Card className="space-y-8 p-8">
                  {selectedStudent ? (
                    <>
                      <div className="flex items-center gap-4">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-slate-50 bg-slate-100 text-lg font-black text-slate-700">{initials(selectedStudent.name)}</div>
                        <div>
                          <h3 className="text-xl font-black text-slate-900">{selectedStudent.name}</h3>
                          <p className="text-sm font-medium text-slate-500">Pack : {selectedStudent.software}</p>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.trainer_space.reactivity')}</label>
                          <StarRating value={trainerRating.reactivity} onChange={(value) => setTrainerRating((prev) => ({ ...prev, reactivity: value }))} size={32} />
                        </div>
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.trainer_space.comprehension')}</label>
                          <StarRating value={trainerRating.comprehension} onChange={(value) => setTrainerRating((prev) => ({ ...prev, comprehension: value }))} size={32} />
                        </div>
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.trainer_space.comment_label')}</label>
                          <textarea value={trainerRating.comment} onChange={(event) => setTrainerRating((prev) => ({ ...prev, comment: event.target.value }))} placeholder={t('ratings.trainer_space.comment_placeholder')} className="h-32 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none transition-all focus:ring-2 focus:ring-[#1e40af]" />
                        </div>
                      </div>

                      <button onClick={handleTrainerSubmit} className="w-full rounded-2xl bg-[#1e40af] py-4 font-black uppercase tracking-widest text-white shadow-lg shadow-blue-900/20 transition-all hover:bg-blue-800">
                        {t('ratings.trainer_space.submit')}
                      </button>
                    </>
                  ) : (
                    <div className="text-sm text-slate-500">{t('ratings.trainer_space.no_students')}</div>
                  )}
                </Card>
              </div>
            </div>
          </motion.div>
        ) : null}

        {activeTab === 'student' ? (
          <motion.div key="student" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mx-auto max-w-4xl space-y-8">
            <div className="relative overflow-hidden rounded-[2rem] bg-emerald-600 p-8 text-white">
              <div className="relative z-10 space-y-2">
                <h2 className="text-3xl font-black tracking-tight">{t('ratings.student_space.title')}</h2>
                <p className="font-medium text-emerald-100 opacity-80">{t('ratings.student_space.subtitle')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="space-y-4 md:col-span-1">
                <h3 className="pl-2 text-sm font-black uppercase tracking-widest text-slate-500">{t('ratings.student_space.select_trainer')}</h3>
                <div className="space-y-2">
                  {trainers.map((trainer) => (
                    <button key={trainer.id} onClick={() => setSelectedTrainerId(trainer.id)} className={cn('flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-all', selectedTrainer?.id === trainer.id ? 'border-emerald-500 bg-white shadow-md' : 'border-transparent bg-slate-50 hover:border-slate-200 hover:bg-white')}>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700">{initials(trainer.name)}</div>
                      <div>
                        <p className="font-bold text-slate-900">{trainer.name}</p>
                        <p className="text-[10px] font-bold uppercase text-slate-400">{trainer.specialty}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <Card className="space-y-8 p-8">
                  {selectedTrainer && selectedStudent ? (
                    <>
                      <div className="flex items-center gap-4">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-slate-50 bg-slate-100 text-lg font-black text-slate-700">{initials(selectedTrainer.name)}</div>
                        <div>
                          <h3 className="text-xl font-black text-slate-900">{selectedTrainer.name}</h3>
                          <p className="text-sm font-medium text-slate-500">{t('common.labels.formation')} : {selectedTrainer.specialty}</p>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.student_space.quality')}</label>
                          <StarRating value={studentRating.quality} onChange={(value) => setStudentRating((prev) => ({ ...prev, quality: value }))} size={32} />
                        </div>
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.student_space.clarity')}</label>
                          <StarRating value={studentRating.clarity} onChange={(value) => setStudentRating((prev) => ({ ...prev, clarity: value }))} size={32} />
                        </div>
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.student_space.availability')}</label>
                          <StarRating value={studentRating.availability} onChange={(value) => setStudentRating((prev) => ({ ...prev, availability: value }))} size={32} />
                        </div>
                        <div className="space-y-3">
                          <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('ratings.student_space.comment_label')}</label>
                          <textarea value={studentRating.comment} onChange={(event) => setStudentRating((prev) => ({ ...prev, comment: event.target.value }))} placeholder={t('ratings.student_space.comment_placeholder')} className="h-32 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none transition-all focus:ring-2 focus:ring-emerald-500" />
                        </div>
                      </div>

                      <button onClick={handleStudentSubmit} className="w-full rounded-2xl bg-emerald-600 py-4 font-black uppercase tracking-widest text-white shadow-lg shadow-emerald-900/20 transition-all hover:bg-emerald-700">
                        {t('ratings.student_space.submit')}
                      </button>
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-700">
                        <CheckCircle2 size={14} />
                        {t('ratings.student_space.real_people_hint', { student: selectedStudent.name, trainer: selectedTrainer.name })}
                      </div>
                    </>
                  ) : (
                    <div className="text-sm text-slate-500">{t('ratings.student_space.no_trainers')}</div>
                  )}
                </Card>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {selectedFeedback ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4" onClick={() => setSelectedFeedback(null)}>
            <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-black text-slate-900">{t('ratings.modals.detail_title')}</h3>
                  <p className="mt-1 text-sm font-medium text-slate-500">{formatFeedbackDateTime(selectedFeedback.postedAt, i18n.language === 'en' ? 'en-US' : 'fr-FR')}</p>
                </div>
                <button onClick={() => setSelectedFeedback(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 hover:border-slate-300">
                  {t('ratings.modals.close')}
                </button>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.sent_by')}</p>
                  <p className="text-sm font-bold text-slate-900">{resolveUserName(selectedFeedback.fromId, students, trainers, directory?.profiles || [], t)}</p>
                  <p className="mt-3 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.received_by')}</p>
                  <p className="text-sm font-bold text-slate-900">{resolveUserName(selectedFeedback.toId, students, trainers, directory?.profiles || [], t)}</p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.comment')}</p>
                  <p className="mt-1 text-sm text-slate-700">{selectedFeedback.comment || t('messages.details.no_messages').split(' ')[0] + ' ' + t('ratings.modals.comment').toLowerCase()}</p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.criteria')}</p>
                  <div className="space-y-2">
                    {Object.entries(selectedFeedback.criteria).map(([criterion, value]) => (
                      <div key={criterion} className="flex items-center justify-between text-sm">
                        <span className="font-semibold capitalize text-slate-700">{criterion.replace(/_/g, ' ')}</span>
                        <div className="flex items-center gap-2">
                          <StarRating value={value} readonly size={12} />
                          <span className="font-black text-slate-900">{value}/5</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {confirmModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4" onClick={() => setConfirmModal(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-xl font-black text-slate-900">{t('common.confirm_title', { defaultValue: 'Confirmer la note' })}</h3>
              <p className="mt-2 text-sm text-slate-600">
                {t('ratings.confirm_message')}
              </p>
              
              <div className="mt-6 flex justify-end gap-3">
                <button onClick={() => setConfirmModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" disabled={actionLoading}>
                  {t('common.cancel', { defaultValue: 'Annuler' })}
                </button>
                <button 
                  onClick={executeSubmit}
                  disabled={actionLoading}
                  className="flex items-center gap-2 rounded-xl bg-[#1e40af] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                >
                  {actionLoading && <Star className="animate-spin" size={14} />}
                  {t('common.actions.confirm')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {alreadyRatedModal && alreadyRatedModal.rating && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4" onClick={() => setAlreadyRatedModal(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-xl font-black text-slate-900">{t('ratings.already_rated_title', { defaultValue: 'Déjà noté ce mois-ci' })}</h3>
              <p className="mt-2 text-sm text-slate-600">
                {t('ratings.already_rated_desc')}
              </p>
              
              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4">
                 <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('ratings.modals.criteria')}</span>
                    <span className="text-[10px] font-black text-slate-900">{formatFeedbackDateTime(alreadyRatedModal.rating.postedAt, i18n.language)}</span>
                 </div>
                 <div className="space-y-1">
                    {Object.entries(alreadyRatedModal.rating.criteria).map(([key, val]) => (
                      <div key={key} className="flex justify-between text-sm">
                        <span className="capitalize text-slate-600">{key.replace(/_/g, ' ')}</span>
                        <div className="flex items-center gap-2">
                           <StarRating value={val} readonly size={10} />
                           <span className="font-bold text-slate-900">{val}/5</span>
                        </div>
                      </div>
                    ))}
                 </div>
                 {alreadyRatedModal.rating.comment && (
                   <div className="mt-3 border-t border-slate-200 pt-3">
                     <p className="text-xs italic text-slate-600">"{alreadyRatedModal.rating.comment}"</p>
                   </div>
                 )}
              </div>

              <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-blue-700">{t('ratings.next_rating_available')}</p>
                <div className="flex gap-4">
                   <div className="text-center">
                      <p className="text-xl font-black leading-none text-blue-900">{getRemainingTime().days}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase text-blue-600">{t('common.day_plural')}</p>
                   </div>
                   <div className="text-center">
                      <p className="text-xl font-black leading-none text-blue-900">{getRemainingTime().hours}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase text-blue-600">{t('common.hour_plural')}</p>
                   </div>
                   <div className="text-center">
                      <p className="text-xl font-black leading-none text-blue-900">{getRemainingTime().minutes}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase text-blue-600">{t('common.minute_plural')}</p>
                   </div>
                </div>
              </div>
              
              <div className="mt-6 flex justify-end">
                <button onClick={() => setAlreadyRatedModal(null)} className="rounded-xl bg-slate-900 px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-black">
                  {t('common.ok')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {submitPopup && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4" onClick={() => setSubmitPopup(null)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start gap-3">
                <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', submitPopup.type === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700')}>
                  {submitPopup.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-black text-slate-900">{submitPopup.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{submitPopup.message}</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button onClick={() => setSubmitPopup(null)} className="rounded-xl bg-[#1e40af] px-6 py-2 text-sm font-bold text-white hover:bg-blue-800 transition-colors">
                  OK
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
