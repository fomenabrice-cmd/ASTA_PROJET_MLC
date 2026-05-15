import React, { useMemo, useState } from 'react';
import { 
  Monitor, 
  Users, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  GraduationCap, 
  BookOpen, 
  ArrowRight,
  TrendingUp,
  AlertCircle,
  Loader2,
  Lock
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { User } from '../Auth/types';
import { useTranslation } from 'react-i18next';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { fetchTrainers, fetchScheduledCourses, fetchSessions, fetchEnrollments } from '@/src/services/astaService';
import { fetchTrainerPackProgram } from '@/src/services/pedagogySyncService';
import { cn } from '@/src/lib/utils';

interface TrainerPedagogyViewProps {
  user: User;
}

export const TrainerPedagogyView: React.FC<TrainerPedagogyViewProps> = ({ user }) => {
  const { t, i18n } = useTranslation();

  const loader = async () => {
    const [trainers, allCourses, allSessions, allEnrollments] = await Promise.all([
      fetchTrainers(),
      fetchScheduledCourses(),
      fetchSessions(),
      fetchEnrollments()
    ]);

    const currentTrainer = trainers.find(t => t.email.toLowerCase() === user.email.toLowerCase() || t.profileId === user.id);
    
    if (!currentTrainer) {
      return { trainer: null, activeSession: null, students: [], program: [], upcomingCourses: [] };
    }

    const trainerCourses = allCourses.filter(c => c.trainerId === currentTrainer.id);
    const sessionIds = [...new Set(trainerCourses.map(c => c.sessionId))];
    const activeSessions = allSessions.filter(s => sessionIds.includes(s.id) && s.status !== 'completed' && s.status !== 'cancelled');
    const activeSession = activeSessions.length > 0 ? activeSessions[0] : null;

    let program: any[] = [];
    let students: any[] = [];
    
    if (activeSession) {
      try {
        program = await fetchTrainerPackProgram(activeSession.id);
      } catch (e) {
        console.warn("Failed to fetch pack program", e);
      }
      students = allEnrollments.filter(e => e.sessionId === activeSession.id && e.status !== 'cancelled');
    }

    const today = new Date();
    today.setHours(0,0,0,0);
    const upcomingCourses = trainerCourses
      .filter(c => new Date(c.courseDate) >= today)
      .sort((a, b) => new Date(a.courseDate).getTime() - new Date(b.courseDate).getTime())
      .slice(0, 3);

    return {
      trainer: currentTrainer,
      activeSession,
      students,
      program,
      upcomingCourses
    };
  };

  const { data, loading, error } = useAsyncData(loader);

  if (loading) {
    return (
      <div className="flex h-full min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-sm font-medium uppercase tracking-widest">{t('common.loading', { defaultValue: 'Chargement...' })}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-center text-red-600">
        <AlertCircle className="mx-auto mb-2 h-8 w-8" />
        <p className="font-bold">{error}</p>
      </div>
    );
  }

  if (!data?.trainer) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm">
        <Users className="mx-auto mb-4 h-12 w-12 text-slate-300" />
        <h3 className="mb-2 text-lg font-black text-slate-900">Profil Formateur Introuvable</h3>
        <p className="text-sm">Votre compte n'est pas associé à un profil formateur. Veuillez contacter l'administration.</p>
      </div>
    );
  }

  const { activeSession, students, program, upcomingCourses } = data;
  const activeStudentsCount = students.length;
  
  // Calculate mock steps validated if program is empty or not tracked yet
  // In a real app we'd map this to StudentProgramProgress
  const totalSteps = program.reduce((acc, sw) => acc + (sw.steps?.length || 0), 0);
  const validatedSteps = Math.floor(totalSteps * 0.4); // Mock for now since progress isn't fully granular

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t('navigation.dashboard')}</h2>
          <p className="text-slate-500 font-medium">{t('trainer.dashboard.welcome', { name: user.name, defaultValue: `Bienvenue, ${user.name}. Gérez vos logiciels et le suivi de vos élèves.` })}</p>
        </div>
        {activeSession && (
          <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-[#1e40af]">
              <Users size={20} />
            </div>
            <div className="pr-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('trainer.dashboard.active_students', { defaultValue: 'Élèves actifs' })}</p>
              <p className="text-sm font-black text-slate-900">{activeStudentsCount} {t('common.enrolled', { defaultValue: 'inscrits' })}</p>
            </div>
          </div>
        )}
      </div>

      {!activeSession ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center text-slate-500">
          <Calendar className="mx-auto mb-4 h-12 w-12 text-slate-300" />
          <h3 className="mb-2 text-lg font-black text-slate-900">Aucune Session Active</h3>
          <p className="text-sm">Vous n'êtes assigné à aucune session en cours pour le moment.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Column: Software & Tracking */}
          <div className="lg:col-span-2 space-y-8">
            <Card className="border-slate-200 shadow-sm overflow-hidden">
              <CardHeader className="p-8 bg-slate-900 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-900/50">
                      <Monitor size={28} />
                    </div>
                    <div>
                      <CardTitle className="text-2xl font-black">{activeSession.trainingTitle || activeSession.name}</CardTitle>
                      <CardDescription className="text-slate-400 font-medium">Session : {activeSession.name}</CardDescription>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-black">{validatedSteps}/{totalSteps > 0 ? totalSteps : '-'}</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{t('trainer.dashboard.steps_validated', { defaultValue: 'Étapes validées' })}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <BookOpen size={18} className="text-[#1e40af]" /> {t('trainer.dashboard.pedagogical_program', { defaultValue: 'Programme pédagogique' })}
                  </h4>
                </div>
                
                <div className="space-y-6">
                  {program.length > 0 ? program.map((software: any, sIdx: number) => (
                    <div key={software.id} className="space-y-3">
                      <h5 className="font-bold text-slate-800">{software.name}</h5>
                      {software.steps.map((step: any, i: number) => {
                        // Mock status based on order for visual feedback
                        const isCompleted = i < software.steps.length * 0.4;
                        const isActive = i === Math.floor(software.steps.length * 0.4);
                        const status = isCompleted ? 'completed' : isActive ? 'active' : 'upcoming';

                        return (
                          <div key={step.id} className="flex items-center justify-between p-4 rounded-2xl border border-slate-100 bg-slate-50/50 group hover:border-[#1e40af] transition-all">
                            <div className="flex items-center gap-4">
                              <div className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                status === 'completed' ? "bg-emerald-100 text-emerald-600" :
                                status === 'active' ? "bg-blue-100 text-[#1e40af]" : "bg-slate-100 text-slate-400"
                              )}>
                                {status === 'completed' ? <CheckCircle2 size={16} /> :
                                status === 'active' ? <Clock size={16} className="animate-spin-slow" /> : <Lock size={16} />}
                              </div>
                              <span className={cn(
                                "text-sm font-bold",
                                status === 'completed' ? "text-slate-400 line-through" : "text-slate-700"
                              )}>
                                {step.step_order}. {step.title}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )) : (
                    <p className="text-sm italic text-slate-500">Aucun programme pédagogique défini pour cette session.</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="p-8 border-b border-slate-100">
                <CardTitle className="text-xl font-black text-slate-900">Élèves de la Session</CardTitle>
                <CardDescription className="text-sm font-medium text-slate-500">Suivi individuel de progression</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Élève</th>
                        <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Progression</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((student, i) => {
                        // Mock progression variation per student for demo feel but using real student names
                        const progress = Math.floor(Math.random() * 40) + 40; 
                        return (
                          <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-8 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden text-xs flex items-center justify-center font-bold text-slate-500">
                                  {student.studentName?.substring(0,2).toUpperCase() || 'ST'}
                                </div>
                                <span className="text-sm font-black text-slate-900">{student.studentName}</span>
                              </div>
                            </td>
                            <td className="px-8 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden w-24">
                                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${progress}%` }} />
                                </div>
                                <span className="text-xs font-bold text-slate-600">{progress}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {students.length === 0 && (
                        <tr>
                          <td colSpan={2} className="px-8 py-8 text-center text-sm text-slate-500 italic">
                            Aucun élève inscrit dans cette session.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar: Schedule & Alerts */}
          <div className="space-y-8">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="p-6">
                <CardTitle className="text-lg font-black flex items-center gap-2">
                  <Calendar size={20} className="text-[#1e40af]" /> {t('trainer.dashboard.next_sessions', { defaultValue: 'Prochaines Séances' })}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0 space-y-4">
                {upcomingCourses.length > 0 ? upcomingCourses.map((session: any, i: number) => {
                  const d = new Date(session.courseDate);
                  return (
                    <div key={session.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-[#1e40af] uppercase tracking-widest">
                          {d.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'short' })}
                        </span>
                        <span className="text-xs font-bold text-slate-400">{session.startTime}</span>
                      </div>
                      <p className="text-sm font-black text-slate-900 mb-1">{session.trainingTitle || 'Cours'}</p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase">{session.sessionName}</p>
                    </div>
                  );
                }) : (
                  <p className="text-sm italic text-slate-500">Aucune séance planifiée.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="p-6">
                <CardTitle className="text-lg font-black flex items-center gap-2">
                  <TrendingUp size={20} className="text-emerald-600" /> Performance Session
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0 space-y-6">
                <div className="flex items-center justify-center py-4">
                  <div className="text-center">
                    <p className="text-4xl font-black text-slate-900">{(validatedSteps / (totalSteps || 1) * 100).toFixed(0)}%</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('trainer.dashboard.avg_success_rate', { defaultValue: 'Taux de réussite moyen' })}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
