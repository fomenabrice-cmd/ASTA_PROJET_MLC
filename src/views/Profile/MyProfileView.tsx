import React, { useCallback, useMemo, useState } from 'react';
import { AlertCircle, BookOpenCheck, Camera, CheckCircle2, LockKeyhole, Save, UserRound, ArrowLeft, MapPin, IdCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/src/components/ui/Card';
import { StudentIdentityCardModal, type StudentIdentityCardData } from '@/src/components/students/StudentIdentityCardModal';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import type { User } from '@/src/views/Auth/types';
import {
  fetchAttendance,
  fetchEnrollments,
  fetchMyProfile,
  fetchMyStaffNotes,
  fetchSessions,
  fetchStudents,
  updateMyPassword,
  updateMyProfile,
  uploadMyProfileAvatar,
} from '@/src/services/astaService';

interface MyProfileViewProps {
  user: User;
  onUserUpdated: (nextUser: User) => void;
  onBack: () => void;
}

export const MyProfileView: React.FC<MyProfileViewProps> = ({ user, onUserUpdated, onBack }) => {
  const { t, i18n } = useTranslation();
  const CAMEROON_DIPLOMAS = [
    'Aucun diplome',
    'CEP',
    'BEPC',
    'CAP',
    'Probatoire',
    'Baccalaureat',
    'GCE Ordinary Level',
    'GCE Advanced Level',
    'BTS',
    'HND',
    'Licence',
    'Master',
    'Doctorat',
  ];
  const loader = useCallback(async () => {
    const [profile, students, enrollments, attendance, sessions, staffNotes] = await Promise.all([
      fetchMyProfile(),
      fetchStudents().catch(() => []),
      fetchEnrollments().catch(() => []),
      fetchAttendance().catch(() => []),
      fetchSessions().catch(() => []),
      fetchMyStaffNotes(30).catch(() => []),
    ]);
    return { profile, students, enrollments, attendance, sessions, staffNotes };
  }, []);

  const { data, loading, error, refresh } = useAsyncData(loader);

  const [fullName, setFullName] = useState(user.name);
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [niu, setNiu] = useState('');
  const [latestDiploma, setLatestDiploma] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatar || null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isStudentCardOpen, setIsStudentCardOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  React.useEffect(() => {
    if (!data?.profile) {
      return;
    }
    setFullName(data.profile.fullName || user.name);
    setPhone(data.profile.phone || '');
    setAvatarPreview(data.profile.avatarUrl || user.avatar || null);
  }, [data?.profile, user.name]);

  const studentTracking = useMemo(() => {
    const myStudent = (data?.students || []).find((student) => student.email?.toLowerCase() === user.email.toLowerCase());
    if (!myStudent) {
      return null;
    }

    const myEnrollments = (data?.enrollments || []).filter((enrollment) => enrollment.studentId === myStudent.id);
    const enrollmentIds = new Set(myEnrollments.map((item) => item.id));
    const myAttendance = (data?.attendance || []).filter((row) => enrollmentIds.has(row.enrollmentId));
    const presentCount = myAttendance.filter((row) => row.status === 'present').length;
    const attendanceRate = myAttendance.length > 0 ? Math.round((presentCount / myAttendance.length) * 100) : 0;

    const personalNotes = myAttendance
      .filter((row) => row.note && row.note.trim().length > 0)
      .slice(0, 10)
      .map((row) => ({
        id: row.id,
        date: row.attendanceDate,
        text: row.note,
      }));

    return {
      myStudent,
      myEnrollments,
      attendanceRate,
      presentCount,
      attendanceCount: myAttendance.length,
      personalNotes,
    };
  }, [data?.attendance, data?.enrollments, data?.students, user.email]);

  const staffTracking = useMemo(() => {
    const sessionsCount = (data?.sessions || []).length;
    const activeSessions = (data?.sessions || []).filter((session) => session.status === 'open' || session.status === 'ongoing').length;
    const learnersCount = (data?.enrollments || []).length;
    return {
      sessionsCount,
      activeSessions,
      learnersCount,
      notes: data?.staffNotes || [],
    };
  }, [data?.enrollments, data?.sessions, data?.staffNotes]);

  const studentCardData = useMemo<StudentIdentityCardData | null>(() => {
    if (!studentTracking?.myStudent) {
      return null;
    }

    const activeEnrollment =
      studentTracking.myEnrollments.find((enrollment) => enrollment.status === 'in_progress' || enrollment.status === 'enrolled') ||
      studentTracking.myEnrollments[0] ||
      null;
    const activeSession = activeEnrollment ? (data?.sessions || []).find((session) => session.id === activeEnrollment.sessionId) : null;

    return {
      studentName: studentTracking.myStudent.fullName,
      studentCode: studentTracking.myStudent.studentCode || activeEnrollment?.studentCode || 'EN COURS',
      trainingTitle: activeEnrollment?.trainingTitle || t('common.labels.formation'),
      sessionName: activeEnrollment?.sessionName || activeSession?.name,
      sessionStartDate: activeSession?.startDate,
      sessionEndDate: activeSession?.endDate,
      avatarUrl: avatarPreview || null,
      balanceDue: activeEnrollment?.balanceDue || 0,
      paymentStatus: activeEnrollment?.paymentStatus || 'unpaid',
      preferredSchedule: activeSession?.preferredSchedule,
      centerLabel: 'ASTA Training Academy',
    };
  }, [avatarPreview, data?.sessions, studentTracking, t]);

  React.useEffect(() => {
    if (!studentTracking?.myStudent) {
      return;
    }
    setDateOfBirth(studentTracking.myStudent.dateOfBirth || '');
    setCity(studentTracking.myStudent.city || '');
    setNeighborhood(studentTracking.myStudent.neighborhood || '');
    setNiu(studentTracking.myStudent.niu || '');
    setLatestDiploma(studentTracking.myStudent.latestDiploma || studentTracking.myStudent.educationLevel || '');
    setBio(studentTracking.myStudent.bio || '');
  }, [studentTracking?.myStudent]);

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setFeedback(null);
    setFeedbackError(null);
    try {
      let nextAvatarPath: string | null | undefined = undefined;
      let nextAvatarUrl: string | undefined = data?.profile?.avatarUrl;

      if (avatarFile) {
        const upload = await uploadMyProfileAvatar(avatarFile);
        nextAvatarPath = upload.path;
        nextAvatarUrl = upload.url;
      }

      const updated = await updateMyProfile({
        fullName,
        phone,
        avatarPath: nextAvatarPath,
        dateOfBirth,
        city,
        neighborhood,
        niu,
        latestDiploma,
        bio,
      });
      if (updated) {
        onUserUpdated({
          ...user,
          name: updated.fullName || fullName,
          email: updated.email || user.email,
          avatar: nextAvatarUrl || updated.avatarUrl || user.avatar,
        });
      }
      setAvatarFile(null);
      setFeedback(t('profile.notifications.profile_update_success'));
      await refresh();
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : t('profile.errors.profile_update_failed'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    setSavingPassword(true);
    setFeedback(null);
    setFeedbackError(null);
    try {
      if (newPassword.length < 8) {
        throw new Error(t('profile.errors.password_too_short'));
      }
      if (newPassword !== confirmPassword) {
        throw new Error(t('profile.errors.password_mismatch'));
      }
      await updateMyPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback(t('profile.notifications.password_update_success'));
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : t('profile.errors.password_update_failed'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#1e40af]">
          <ArrowLeft size={16} />
          {t('common.actions.back')}
        </button>
        {user.role === 'student' && studentCardData ? (
          <Button variant="outline" onClick={() => setIsStudentCardOpen(true)} className="border-slate-200 text-slate-700 hover:bg-slate-50">
            <IdCard size={16} className="mr-2" />
            Carte eleve
          </Button>
        ) : null}
      </div>

      <div>
        <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('profile.title')}</h2>
        <p className="text-slate-500">{t('profile.subtitle')}</p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : null}
      {feedback ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{feedback}</div>
      ) : null}
      {feedbackError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{feedbackError}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl"><UserRound size={18} /> {t('profile.sections.user_info')}</CardTitle>
              <CardDescription>{t('profile.sections.user_info_subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center">
                <div className="h-24 w-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Photo de profil" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-300">
                      <UserRound size={36} />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-900">Photo de profil</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ajoutez une photo nette pour faciliter l identification par les formateurs et les entreprises.
                  </p>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100">
                    <Camera size={14} />
                    Choisir une photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;
                        setAvatarFile(file);
                        if (file) {
                          setAvatarPreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.full_name')}</label>
                  <input
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.phone')}</label>
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.email')}</label>
                  <input
                    value={data?.profile?.email || user.email}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.role')}</label>
                  <input
                    value={user.email === 'fomenabrice@gmail.com' ? 'Superadmin' : t(`users.roles.${data?.profile?.role || user.role}`)}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500"
                  />
                </div>
              </div>
              {user.role === 'student' ? (
                <>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Date de naissance</label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(event) => setDateOfBirth(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">NIU</label>
                      <input
                        value={niu}
                        onChange={(event) => setNiu(event.target.value)}
                        placeholder="Numéro d identifiant unique"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Ville de residence</label>
                      <div className="relative">
                        <MapPin size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          value={city}
                          onChange={(event) => setCity(event.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Quartier</label>
                      <input
                        value={neighborhood}
                        onChange={(event) => setNeighborhood(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Dernier diplome</label>
                      <div className="relative">
                        <IdCard size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select
                          value={latestDiploma}
                          onChange={(event) => setLatestDiploma(event.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                        >
                          <option value="">Selectionner</option>
                          {CAMEROON_DIPLOMAS.map((diploma) => (
                            <option key={diploma} value={diploma}>
                              {diploma}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Matricule eleve</label>
                      <input
                        value={studentTracking?.myStudent?.studentCode || ''}
                        disabled
                        className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Description personnelle</label>
                    <textarea
                      value={bio}
                      onChange={(event) => setBio(event.target.value)}
                      rows={4}
                      placeholder="Parlez de vous, de vos objectifs, de vos forces et du type de stage recherche."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                    />
                  </div>
                </>
              ) : null}
              <div className="flex justify-end">
                <Button onClick={() => void handleSaveProfile()} disabled={savingProfile || loading} className="gap-2 bg-[#1e40af] hover:bg-blue-900">
                  <Save size={14} />
                  {savingProfile ? t('common.actions.saving') : t('common.actions.save')}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl"><LockKeyhole size={18} /> {t('profile.sections.security')}</CardTitle>
              <CardDescription>{t('profile.sections.security_subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.new_password')}</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.labels.confirm_password')}</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => void handleChangePassword()} disabled={savingPassword} className="gap-2 bg-slate-900 hover:bg-black">
                  <LockKeyhole size={14} />
                  {savingPassword ? t('profile.actions.updating_password') : t('profile.actions.update_password')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl"><AlertCircle size={18} /> {t('profile.sections.notes')}</CardTitle>
              <CardDescription>{t('profile.sections.notes_subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(user.role === 'student' ? studentTracking?.personalNotes : staffTracking.notes)?.map((note: any) => (
                <div key={note.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{new Date(note.date).toLocaleDateString(i18n.language)}</p>
                  <p className="mt-1 text-sm text-slate-700">{note.text}</p>
                </div>
              ))}
              {!loading && (user.role === 'student' ? studentTracking?.personalNotes?.length : staffTracking.notes.length) === 0 ? (
                <p className="text-sm text-slate-500">{t('profile.details.no_notes')}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl"><BookOpenCheck size={18} /> {t('profile.sections.tracking')}</CardTitle>
              <CardDescription>{t('profile.sections.tracking_subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {user.role === 'student' ? (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.details.attendance')}</p>
                    <p className="text-xl font-black text-slate-900">{studentTracking?.attendanceRate || 0}%</p>
                    <p className="text-xs text-slate-500">
                      {t('profile.details.attendance_stats', { present: studentTracking?.presentCount || 0, total: studentTracking?.attendanceCount || 0 })}
                    </p>
                  </div>
                  {(studentTracking?.myEnrollments || []).map((enrollment) => (
                    <div key={enrollment.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-sm font-bold text-slate-900">{enrollment.trainingTitle || t('common.labels.formation')}</p>
                      <p className="text-xs text-slate-500">{t('common.labels.session')}: {enrollment.sessionName || '-'}</p>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-slate-500">{t('common.labels.status')}: {t(`enrollments.status.${enrollment.status}`)}</span>
                        <span className="font-bold text-[#1e40af]">{t(`enrollments.payment_status.${enrollment.paymentStatus}`)}</span>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.details.visible_sessions')}</p>
                    <p className="text-xl font-black text-slate-900">{staffTracking.sessionsCount}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.details.active_sessions')}</p>
                    <p className="text-xl font-black text-emerald-700">{staffTracking.activeSessions}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('profile.details.tracked_students')}</p>
                    <p className="text-xl font-black text-[#1e40af]">{staffTracking.learnersCount}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {feedback && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} />
                {feedback}
              </div>
            </div>
          )}
        </div>
      </div>

      <StudentIdentityCardModal open={isStudentCardOpen} data={studentCardData} onClose={() => setIsStudentCardOpen(false)} />
    </div>
  );
};
