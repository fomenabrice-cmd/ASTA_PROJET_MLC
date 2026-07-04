import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback } from 'react';
import { AlertCircle, CheckCircle2, Filter, MoreVertical, Search, UserPlus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { User } from '@/src/types/asta';
import { StudentProfileView } from './StudentProfileView';
import { PersonnelProfileView } from './PersonnelProfileView';
import { cn } from '@/src/lib/utils';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import {
  adminUpdateUserProfile,
  createPrivilegedProfileUser,
  createStudentUser,
  createTrainerUser,
  fetchEnrollments,
  fetchProfiles,
  fetchSessions,
  fetchStudents,
  fetchTrainings,
  fetchTrainers,
  provisionStaffAccount,
  provisionStudentAccount,
  saveEnrollment,
} from '@/src/services/astaService';
import { useRegistration } from '@/src/context/RegistrationContext';
import type { AppRole } from '@/src/types/asta';

interface NewUserForm {
  fullName: string;
  email: string;
  phone: string;
  role: 'student' | 'personnel' | 'secretary' | 'admin';
  sessionId: string;
  formation: string;
}

interface UserCreationSuccess {
  mode: 'generic' | 'student';
  title: string;
  message: string;
  studentId?: string;
  studentCode?: string;
  studentName?: string;
  sessionName?: string;
  trainingTitle?: string;
  registrationFee?: number;
  tuitionFee?: number;
  generatedPassword?: string;
  accountEmail?: string;
}

interface EditUserForm {
  targetType: 'profile' | 'student' | 'trainer';
  targetId: string;
  fullName: string;
  email: string;
  phone: string;
  role: User['role'];
  formation: string;
  status: 'active' | 'inactive';
  confirmPassword: string;
  newPassword?: string;
}

export const UsersView: React.FC<{ 
  currentUserRole: AppRole; 
  currentUserEmail: string;
  currentUserCenterId?: string;
}> = ({
  currentUserRole,
  currentUserEmail,
  currentUserCenterId,
}) => {
  const { t, i18n } = useTranslation();
  const { refresh: refreshRegistration } = useRegistration();
  const loader = useCallback(async () => {
    const errors: string[] = [];

    let profiles: Awaited<ReturnType<typeof fetchProfiles>> = [];
    let students: Awaited<ReturnType<typeof fetchStudents>> = [];
    let trainers: Awaited<ReturnType<typeof fetchTrainers>> = [];
    let enrollments: Awaited<ReturnType<typeof fetchEnrollments>> = [];
    let sessions: Awaited<ReturnType<typeof fetchSessions>> = [];
    let trainings: Awaited<ReturnType<typeof fetchTrainings>> = [];

    try {
      profiles = await fetchProfiles();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les profils.');
      console.warn('[users] profiles load failed', err);
    }

    try {
      students = await fetchStudents();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les eleves.');
      console.warn('[users] students load failed', err);
    }

    try {
      trainers = await fetchTrainers();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les formateurs.');
      console.warn('[users] trainers load failed', err);
    }

    try {
      enrollments = await fetchEnrollments();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les inscriptions.');
      console.warn('[users] enrollments load failed', err);
    }

    try {
      sessions = await fetchSessions();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les sessions.');
      console.warn('[users] sessions load failed', err);
    }

    try {
      trainings = await fetchTrainings();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible de charger les packs de formation.');
      console.warn('[users] trainings load failed', err);
    }

    return {
      profiles,
      students,
      trainers,
      enrollments,
      sessions,
      trainings,
      partialError: errors.length > 0 ? t('users.partial_error', { errors: errors.join(' | ') }) : '',
    };
  }, [t]);

  const { data, loading, error, refresh } = useAsyncData(loader);
  const isSuperadmin = currentUserEmail.trim().toLowerCase() === 'fomenabrice@gmail.com';

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'staff' | 'students'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<User | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successModal, setSuccessModal] = useState<UserCreationSuccess | null>(null);
  const [provisioningPassword, setProvisioningPassword] = useState(false);
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [profileProvisioningPassword, setProfileProvisioningPassword] = useState(false);
  const [profileAccountMessage, setProfileAccountMessage] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditUserForm | null>(null);
  const [studentCredentialsCache, setStudentCredentialsCache] = useState<
    Record<string, { email: string; password: string; generatedAt: string }>
  >({});
  const [newUser, setNewUser] = useState<NewUserForm>({
    fullName: '',
    email: '',
    phone: '',
    role: 'student',
    sessionId: '',
    formation: '',
  });

  const activeSessions = useMemo(
    () => (data?.sessions || []).filter((session) => session.status !== 'completed' && session.status !== 'cancelled'),
    [data?.sessions]
  );
  const canManageAccounts = currentUserRole === 'admin' || currentUserRole === 'secretary';
  const canEditUsers = currentUserRole === 'admin';

  const users = useMemo<User[]>(() => {
    if (!data) {
      return [];
    }

    const profileUsers: User[] = data.profiles
      .filter((profile) => profile.role !== 'student')
      .map((profile) => ({
        id: profile.id,
        name: profile.fullName || profile.email || t('users.table.unknown'),
        email: profile.email || '-',
        phone: profile.phone || undefined,
        role:
          profile.role === 'trainer'
            ? 'personnel'
            : profile.role === 'student'
              ? 'student'
              : profile.role === 'superadmin'
                ? 'admin'
                : profile.role,
        entityType: 'profile',
        profileId: profile.id,
        status: profile.id ? 'active' : 'inactive',
        joinDate: profile.createdAt,
        hasAccount: Boolean(profile.id),
        accountEmail: profile.email || '',
        lastSeenAt: profile.lastSeenAt,
        avatarUrl: profile.avatarUrl,
      }));

    const trainerUsers: User[] = data.trainers
      .filter((trainer) => !trainer.profileId)
      .map((trainer) => ({
        id: trainer.id,
        name: trainer.fullName,
        email: trainer.email || `${trainer.id}@asta.local`,
        phone: trainer.phone || undefined,
        role: 'personnel',
        entityType: 'trainer',
        trainerId: trainer.id,
        status: 'inactive',
        joinDate: new Date().toISOString(),
        formation: trainer.specialty || 'Encadrement pedagogique',
      }));

    const studentUsers: User[] = data.students.map((student) => {
      const studentEnrollments = data.enrollments.filter((item) => item.studentId === student.id);
      const totalDue = studentEnrollments.reduce((sum, enrollment) => sum + enrollment.finalAmount, 0);
      const totalPaid = studentEnrollments.reduce((sum, enrollment) => sum + enrollment.amountPaid, 0);
      const profileByEmail = data.profiles.find(
        (profile) =>
          (profile.email || '').trim().toLowerCase() !== '' &&
          (profile.email || '').trim().toLowerCase() === (student.email || '').trim().toLowerCase()
      );
      const cachedCredentials = studentCredentialsCache[student.id];
      const linkedProfile = data.profiles.find((profile) => profile.id === student.profileId) || profileByEmail;
      const paymentStatus: User['paymentStatus'] =
        totalDue <= 0 ? 'unpaid' : totalPaid <= 0 ? 'unpaid' : totalPaid >= totalDue ? 'paid' : 'partial';

      return {
        id: student.id,
        entityType: 'student',
        studentId: student.id,
        profileId: student.profileId || linkedProfile?.id,
        name: student.fullName,
        email: student.email || `${student.id}@asta.local`,
        phone: student.phone || undefined,
        role: 'student',
        status: student.profileId || linkedProfile || cachedCredentials ? 'active' : 'inactive',
        paymentStatus,
        joinDate: student.createdAt,
        formation: studentEnrollments[0]?.trainingTitle || t('users.table.formation_default'),
        tuitionDue: totalDue,
        tuitionPaid: totalPaid,
        progress: totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 0,
        hasAccount: Boolean(student.profileId || linkedProfile || cachedCredentials),
        accountEmail: cachedCredentials?.email || student.email || linkedProfile?.email || '',
        generatedPassword: cachedCredentials?.password,
        credentialsGeneratedAt: cachedCredentials?.generatedAt,
        lastSeenAt: linkedProfile?.lastSeenAt,
        avatarUrl: linkedProfile?.avatarUrl,
        payments: studentEnrollments.flatMap((enrollment) =>
          (enrollment.payments || []).map((payment) => ({
            id: payment.id,
            amount: payment.amount,
            date: payment.paymentDate,
            method: payment.paymentMethod,
          }))
        ),
      };
    });

    const merged = new Map<string, User>();
    const allUsersList = [...profileUsers, ...trainerUsers, ...studentUsers];
    allUsersList.forEach((user) => merged.set(user.id, user));
    const allUsers = Array.from(merged.values());

    if (currentUserRole === 'student') {
      const myStudent = studentUsers.find(
        (s) => s.email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase()
      );
      if (myStudent && myStudent.currentSessionId) {
        return studentUsers
          .filter((s) => s.currentSessionId === myStudent.currentSessionId)
          .sort((left, right) => (left.name || '').localeCompare(right.name || ''));
      }
      return myStudent ? [myStudent] : [];
    }

    return allUsers.sort((left, right) => (left.name || '').localeCompare(right.name || ''));
  }, [data, studentCredentialsCache, currentUserRole, currentUserEmail]);

  const openEditModalForUser = (user: User) => {
    if (!canEditUsers) {
      return;
    }

    const targetType = user.entityType || (user.role === 'student' ? 'student' : 'profile');
    const targetId =
      targetType === 'student'
        ? user.studentId || user.id
        : targetType === 'trainer'
          ? user.trainerId || user.id
          : user.profileId || user.id;

    setEditError(null);
    setEditForm({
      targetType,
      targetId,
      fullName: user.name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      formation: user.formation || '',
      status: user.status,
      confirmPassword: '',
    });
    setEditModalOpen(true);
  };

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) || user.email.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
      const matchesPayment = paymentFilter === 'all' || user.paymentStatus === paymentFilter;
      let matchesTab = true;
      if (activeTab === 'staff') {
        matchesTab = user.role !== 'student';
      }
      if (activeTab === 'students') {
        matchesTab = user.role === 'student';
      }
      return matchesSearch && matchesStatus && matchesPayment && matchesTab;
    });
  }, [activeTab, paymentFilter, searchTerm, statusFilter, users]);

  const handleCreateUser = async () => {
    if (!newUser.fullName) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      if (newUser.role === 'student') {
        if (!newUser.sessionId) {
          throw new Error(t('users.modals.create.errors.session_required'));
        }

        const selectedSession = (data?.sessions || []).find((session) => session.id === newUser.sessionId);
        if (!selectedSession) {
          throw new Error(t('users.modals.create.errors.invalid_session'));
        }

        const selectedTraining = (data?.trainings || []).find((training) => training.id === selectedSession.trainingId);
        if (!selectedTraining) {
          throw new Error(t('users.modals.create.errors.no_training'));
        }

        const createdStudent = await createStudentUser({
          fullName: newUser.fullName,
          email: newUser.email || undefined,
          phone: newUser.phone || undefined,
          profession: newUser.formation || selectedTraining.title || undefined,
        });

        await saveEnrollment({
          studentId: createdStudent.id,
          trainingId: selectedSession.trainingId,
          sessionId: selectedSession.id,
          centerId: currentUserCenterId,
          registrationFee: selectedTraining.registrationFee > 0 ? selectedTraining.registrationFee : 15000,
          tuitionFee: selectedTraining.tuitionFee,
          discountAmount: 0,
          status: 'enrolled',
        });

        setSuccessModal({
          mode: 'student',
          title: t('users.modals.success.student.title'),
          message: t('users.modals.success.student.message'),
          studentId: createdStudent.id,
          studentCode: createdStudent.studentCode,
          studentName: createdStudent.fullName,
          sessionName: selectedSession.name,
          trainingTitle: selectedTraining.title,
          registrationFee: selectedTraining.registrationFee > 0 ? selectedTraining.registrationFee : 15000,
          tuitionFee: selectedTraining.tuitionFee,
          accountEmail: createdStudent.email || newUser.email || undefined,
        });
      } else if (newUser.role === 'personnel') {
        await createTrainerUser({
          fullName: newUser.fullName,
          email: newUser.email || undefined,
          phone: newUser.phone || undefined,
          specialty: newUser.formation || undefined,
        });
      } else {
        if (!newUser.email) {
          throw new Error(t('users.modals.create.errors.email_required'));
        }
        await createPrivilegedProfileUser({
          fullName: newUser.fullName,
          email: newUser.email,
          phone: newUser.phone || undefined,
          role: newUser.role === 'admin' ? 'admin' : 'secretary',
        });

        setSuccessModal({
          mode: 'generic',
          title: t('users.modals.success.generic.title'),
          message:
            newUser.role === 'admin'
              ? t('users.modals.success.generic.admin_message')
              : t('users.modals.success.generic.secretary_message'),
        });
      }

      await refresh();
      await refreshRegistration();
      setIsModalOpen(false);
      setNewUser({ fullName: '', email: '', phone: '', role: 'student', sessionId: '', formation: '' });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la creation utilisateur.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateStaffPassword = async () => {
    if (!selectedStaff) {
      return;
    }
    if (!canManageAccounts) {
      setAccountMessage('Seuls les administrateurs et secretaires peuvent activer les comptes.');
      return;
    }
    const canProvisionPrivilegedAccount =
      currentUserRole === 'admin' && ['secretary', 'admin'].includes(selectedStaff.role);
    const canProvisionStaffAccount = ['personnel', 'intern'].includes(selectedStaff.role);

    if (!canProvisionStaffAccount && !canProvisionPrivilegedAccount) {
      setAccountMessage("Ce profil ne peut pas etre regenere depuis cette fiche.");
      return;
    }

    const targetUserId = selectedStaff.profileId;
    const targetTrainerId = selectedStaff.trainerId;
    if (!targetUserId && !targetTrainerId) {
      setAccountMessage("Ce membre du personnel n'est pas encore activable.");
      return;
    }

    setProvisioningPassword(true);
    setAccountMessage(null);
    try {
      const account = await provisionStaffAccount({ userId: targetUserId, trainerId: targetTrainerId });
      setAccountMessage(
        canProvisionPrivilegedAccount
          ? t('users.provisioning.privileged_success')
          : t('users.provisioning.staff_success')
      );
      
      // Update selectedStaff state to reflect changes
      setSelectedStaff(prev => prev ? {
        ...prev,
        hasAccount: true,
        accountEmail: account.email,
        generatedPassword: account.password,
        credentialsGeneratedAt: new Date().toISOString()
      } : null);

      await refresh();
    } catch (err) {
      setAccountMessage(err instanceof Error ? `Erreur: ${err.message}` : t('users.provisioning.error_generic'));
    } finally {
      setProvisioningPassword(false);
    }
  };

  const handleGenerateStudentPassword = async () => {
    const targetStudentId = successModal?.studentId;
    const fallbackEmail = successModal?.accountEmail || '';
    if (!targetStudentId) {
      return;
    }

    setProvisioningPassword(true);
    setSubmitError(null);
    try {
      const account = await provisionStudentAccount({ studentId: successModal.studentId });
      setSuccessModal((prev) =>
        prev
          ? {
              ...prev,
              generatedPassword: account.password,
              accountEmail: account.email || prev.accountEmail,
              message: t('users.provisioning.student_success'),
            }
          : prev
      );
      setStudentCredentialsCache((prev) => ({
        ...prev,
        [targetStudentId]: {
          email: account.email || fallbackEmail,
          password: account.password,
          generatedAt: new Date().toISOString(),
        },
      }));
      await refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Impossible de generer le mot de passe eleve.');
    } finally {
      setProvisioningPassword(false);
    }
  };

  const handleActivateStudentAccountFromProfile = async (student: User) => {
    if (!canManageAccounts) {
      setProfileAccountMessage('Seuls les administrateurs et secretaires peuvent activer les comptes.');
      return;
    }

    const targetStudentId = student.studentId || student.id;
    if (!targetStudentId) {
      setProfileAccountMessage("Impossible d'identifier cet eleve.");
      return;
    }

    setProfileProvisioningPassword(true);
    setProfileAccountMessage(null);
    setSubmitError(null);
    try {
      const account = await provisionStudentAccount({ studentId: targetStudentId });
      const generatedAt = new Date().toISOString();
      setStudentCredentialsCache((prev) => ({
        ...prev,
        [targetStudentId]: {
          email: account.email || student.email,
          password: account.password,
          generatedAt,
        },
      }));
      setSelectedStudent((prev) =>
        prev
          ? {
              ...prev,
              hasAccount: true,
              accountEmail: account.email || prev.email,
              generatedPassword: account.password,
              credentialsGeneratedAt: generatedAt,
            }
          : prev
      );
      setProfileAccountMessage(t('users.provisioning.activate_success'));
      await refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Impossible d activer le compte eleve.');
    } finally {
      setProfileProvisioningPassword(false);
    }
  };

  const handleSubmitUserUpdate = async () => {
    if (!editForm) {
      return;
    }

    setEditSubmitting(true);
    setEditError(null);
    try {
      await adminUpdateUserProfile({
        targetType: editForm.targetType,
        targetId: editForm.targetId,
        fullName: editForm.fullName,
        email: editForm.email,
        phone: editForm.phone || undefined,
        role:
          editForm.targetType === 'student'
            ? 'student'
            : editForm.targetType === 'trainer'
              ? 'trainer'
              : editForm.role === 'personnel'
                ? 'trainer'
                : editForm.role,
        formation: editForm.formation || undefined,
        status: editForm.status,
        confirmPassword: editForm.confirmPassword,
        newPassword: editForm.newPassword,
      });

      const updatedRole = editForm.targetType === 'student' ? 'student' : editForm.role;
      const updatedFields = {
        name: editForm.fullName,
        email: editForm.email,
        phone: editForm.phone || undefined,
        role: updatedRole,
        formation: editForm.formation || undefined,
        status: editForm.status,
      } as Partial<User>;

      setSelectedStudent((prev) =>
        prev && prev.studentId === editForm.targetId
          ? {
              ...prev,
              ...updatedFields,
            }
          : prev
      );
      setSelectedStaff((prev) => {
        if (!prev) {
          return prev;
        }
        const matchesTarget =
          (editForm.targetType === 'profile' && prev.profileId === editForm.targetId) ||
          (editForm.targetType === 'trainer' && prev.trainerId === editForm.targetId);
        return matchesTarget
          ? {
              ...prev,
              ...updatedFields,
            }
          : prev;
      });

      setEditModalOpen(false);
      setEditForm(null);
      await refresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : t('users.modals.edit.error'));
    } finally {
      setEditSubmitting(false);
    }
  };

  const getRoleLabel = (role: AppRole | string, email?: string) => {
    if (email === 'fomenabrice@gmail.com') {
      return t('users.roles.superadmin');
    }
    switch (role) {
      case 'admin':
        return t('users.roles.admin');
      case 'secretary':
        return t('users.roles.secretary');
      case 'personnel':
        return t('users.roles.personnel');
      case 'intern':
        return t('users.roles.intern');
      case 'student':
        return t('users.roles.student');
      default:
        return role;
    }
  };

  if (selectedStudent) {
    return (
      <StudentProfileView
        user={selectedStudent}
        onBack={() => {
          setSelectedStudent(null);
          setProfileAccountMessage(null);
        }}
        onActivateAccount={canManageAccounts ? () => void handleActivateStudentAccountFromProfile(selectedStudent) : undefined}
        onEditProfile={canEditUsers ? () => openEditModalForUser(selectedStudent) : undefined}
        accountActionLoading={profileProvisioningPassword}
        accountMessage={profileAccountMessage}
      />
    );
  }

  if (selectedStaff) {
    const staffCanBeActivated =
      canManageAccounts &&
      (
        ['personnel', 'intern'].includes(selectedStaff.role) ||
        (currentUserRole === 'admin' && ['secretary', 'admin'].includes(selectedStaff.role))
      ) &&
      Boolean(selectedStaff.profileId || selectedStaff.trainerId);
    return (
      <PersonnelProfileView
        user={selectedStaff}
        onBack={() => {
          setSelectedStaff(null);
          setAccountMessage(null);
        }}
        onActivateAccount={staffCanBeActivated ? handleGenerateStaffPassword : undefined}
        onEditProfile={canEditUsers ? () => openEditModalForUser(selectedStaff) : undefined}
        accountActionLoading={provisioningPassword}
        accountMessage={accountMessage}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">{t('users.title')}</h2>
          <p className="text-slate-500">{t('users.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Button
              variant="outline"
              className={cn('flex gap-2', (statusFilter !== 'all' || paymentFilter !== 'all') && 'border-blue-500 bg-blue-50 text-blue-700')}
              onClick={() => setIsFilterOpen(!isFilterOpen)}
            >
              <Filter size={18} />
              {statusFilter !== 'all' || paymentFilter !== 'all' ? t('users.filters.active_filters') : t('users.filters.label')}
            </Button>

            <AnimatePresence>
              {isFilterOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsFilterOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 z-50 mt-2 w-64 space-y-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-2xl"
                  >
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('users.filters.status_account')}</label>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                        {(['all', 'active', 'inactive'] as const).map((value) => (
                          <button
                            key={value}
                            onClick={() => setStatusFilter(value)}
                            className={cn(
                              'rounded-md py-1 text-[10px] font-bold capitalize transition-all',
                              statusFilter === value ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                            )}
                          >
                            {value === 'all' ? t('users.filters.all') : value === 'active' ? t('users.filters.active') : t('users.filters.inactive')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeTab !== 'staff' ? (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('users.filters.status_payment')}</label>
                        <div className="flex flex-col gap-1">
                          {(['all', 'paid', 'partial', 'unpaid'] as const).map((value) => (
                            <button
                              key={value}
                              onClick={() => setPaymentFilter(value)}
                              className={cn(
                                'rounded-lg px-3 py-2 text-left text-xs font-medium transition-all',
                                paymentFilter === value ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'
                              )}
                            >
                              {value === 'all' ? t('users.filters.all_payments') : value === 'paid' ? t('users.filters.paid') : value === 'partial' ? t('users.filters.partial') : t('users.filters.unpaid')}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                </>
              ) : null}
            </AnimatePresence>
          </div>

          <Button className="flex gap-2" onClick={() => setIsModalOpen(true)}>
            <UserPlus size={18} />
            {t('users.add_user')}
          </Button>
        </div>
      </div>

      {error || submitError || data?.partialError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || submitError || data?.partialError}
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b border-slate-100 pb-0">
          <div className="mb-4 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex w-fit rounded-lg bg-slate-100 p-1">
              <button onClick={() => setActiveTab('all')} className={tabClass(activeTab === 'all')}>{t('users.tabs.all')}</button>
              <button onClick={() => setActiveTab('staff')} className={tabClass(activeTab === 'staff')}>{t('users.tabs.staff')}</button>
              <button onClick={() => setActiveTab('students')} className={tabClass(activeTab === 'students')}>{t('users.tabs.students')}</button>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <Input placeholder={t('users.search_placeholder')} className="pl-10" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-4">{t('users.table.user')}</th>
                  <th className="px-6 py-4">{t('users.table.role')}</th>
                  <th className="px-6 py-4">{t('users.table.status')}</th>
                  <th className="px-6 py-4">{t('users.table.payment')}</th>
                  <th className="px-6 py-4">{t('users.table.join_date')}</th>
                  <th className="px-6 py-4 text-right">{t('users.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">{t('users.loading')}</td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">{t('users.no_users')}</td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="group cursor-pointer transition-colors hover:bg-slate-50/50"
                      onClick={() => {
                        if (user.role === 'student') {
                          setSelectedStudent(user);
                          setProfileAccountMessage(null);
                        } else {
                          setSelectedStaff(user);
                          setAccountMessage(null);
                        }
                      }}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
                          <div>
                            <p className="font-medium text-slate-900">{user.name}</p>
                            <p className="text-xs text-slate-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{getRoleLabel(user.role, user.email)}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          {(() => {
                            if (!user.profileId) {
                              return (
                                <span className="inline-flex w-fit items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 uppercase">
                                  {t('users.filters.inactive')}
                                </span>
                              );
                            }
                            
                            const lastSeenAt = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
                            const isOnline = Date.now() - lastSeenAt < 5 * 60 * 1000;

                            if (isOnline) {
                              return (
                                <div className="flex items-center gap-2">
                                  <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                                  </span>
                                  <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-tighter">{t('COMMON.STATUS.ONLINE')}</span>
                                </div>
                              );
                            }

                            return (
                              <div className="flex flex-col">
                                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-tighter">{t('COMMON.STATUS.OFFLINE')}</span>
                                <span className="text-[10px] text-slate-500">
                                  {user.lastSeenAt ? new Date(user.lastSeenAt).toLocaleString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  }) : t('users.table.never')}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {user.role === 'student' ? user.paymentStatus || '-' : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">{new Date(user.joinDate).toLocaleDateString('fr-FR')}</td>
                      <td className="px-6 py-4 text-right">
                        <button className="p-1 text-slate-400 hover:text-slate-600">
                          <MoreVertical size={18} />
                        </button>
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
        {isModalOpen ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 p-6">
                <h3 className="text-xl font-bold text-slate-900">{t('users.modals.create.title')}</h3>
                <button onClick={() => setIsModalOpen(false)} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100">
                  <X size={20} />
                </button>
              </div>
              <div className="space-y-4 p-6">
                <div className="grid grid-cols-2 gap-4">
                  <Input placeholder={t('users.modals.create.full_name')} value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} />
                  <Input placeholder={t('users.modals.create.email')} type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input placeholder={t('users.modals.create.phone')} value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
                  <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as NewUserForm['role'] })}>
                    <option value="student">{t('users.roles.student')}</option>
                    <option value="personnel">{t('users.roles.personnel')}</option>
                    {currentUserRole === 'admin' ? <option value="secretary">{t('users.roles.secretary')}</option> : null}
                    {currentUserRole === 'admin' ? <option value="admin">{t('users.roles.admin')}</option> : null}
                  </select>
                </div>
                {newUser.role === 'student' ? (
                  <select
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    value={newUser.sessionId}
                    onChange={(e) => setNewUser({ ...newUser, sessionId: e.target.value })}
                  >
                    <option value="">{t('users.modals.create.session_placeholder')}</option>
                    {activeSessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.name} - {session.trainingTitle || 'Pack'}
                      </option>
                    ))}
                  </select>
                ) : null}
                <Input placeholder={t('users.modals.create.formation')} value={newUser.formation} onChange={(e) => setNewUser({ ...newUser, formation: e.target.value })} />
                {newUser.role === 'admin' || newUser.role === 'secretary' ? (
                  <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700">
                    <AlertCircle size={14} className="mt-0.5" />
                    Le compte Auth est cree automatiquement et une invitation email est envoyee.
                  </div>
                ) : null}
              </div>
              <div className="flex justify-end gap-3 bg-slate-50 p-6">
                <Button variant="outline" onClick={() => setIsModalOpen(false)}>{t('users.modals.create.cancel')}</Button>
                <Button onClick={() => void handleCreateUser()} disabled={submitting}>{submitting ? t('users.modals.create.submitting') : t('users.modals.create.submit')}</Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {editModalOpen && editForm ? (
          <div className="fixed inset-0 z-[115] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => {
                setEditModalOpen(false);
                setEditForm(null);
                setEditError(null);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 16 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 p-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">{t('users.modals.edit.title')}</h3>
                  <p className="text-sm text-slate-500">Validation reservee a l'administrateur avec confirmation du mot de passe.</p>
                </div>
                <button
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditForm(null);
                    setEditError(null);
                  }}
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4 p-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    placeholder={t('users.modals.edit.full_name')}
                    value={editForm.fullName}
                    onChange={(e) => setEditForm((prev) => (prev ? { ...prev, fullName: e.target.value } : prev))}
                  />
                  <Input
                    placeholder={t('users.modals.edit.email')}
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((prev) => (prev ? { ...prev, email: e.target.value } : prev))}
                  />
                  <Input
                    placeholder={t('users.modals.edit.phone')}
                    value={editForm.phone}
                    onChange={(e) => setEditForm((prev) => (prev ? { ...prev, phone: e.target.value } : prev))}
                  />
                  <select
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((prev) => (prev ? { ...prev, status: e.target.value as EditUserForm['status'] } : prev))
                    }
                  >
                    <option value="active">{t('users.filters.active')}</option>
                    <option value="inactive">{t('users.filters.inactive')}</option>
                  </select>
                </div>

                {editForm.targetType === 'profile' ? (
                  <select
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    value={editForm.role}
                    onChange={(e) =>
                      setEditForm((prev) => (prev ? { ...prev, role: e.target.value as User['role'] } : prev))
                    }
                  >
                    <option value="personnel">{t('users.roles.personnel')}</option>
                    <option value="secretary">{t('users.roles.secretary')}</option>
                    <option value="admin">{t('users.roles.admin')}</option>
                  </select>
                ) : null}

                <Input
                  placeholder={t('users.modals.edit.formation')}
                  value={editForm.formation}
                  onChange={(e) => setEditForm((prev) => (prev ? { ...prev, formation: e.target.value } : prev))}
                />

                <Input
                  placeholder={t('users.modals.edit.confirm_password')}
                  type="password"
                  value={editForm.confirmPassword}
                  onChange={(e) => setEditForm((prev) => (prev ? { ...prev, confirmPassword: e.target.value } : prev))}
                />

                {isSuperadmin && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-blue-500">Contrôle Superadmin</p>
                    <Input
                      placeholder={t('users.modals.edit.new_password')}
                      type="text"
                      value={editForm.newPassword || ''}
                      onChange={(e) => setEditForm((prev) => (prev ? { ...prev, newPassword: e.target.value } : prev))}
                    />
                  </div>
                )}

                {editError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{editError}</div>
                ) : null}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditForm(null);
                    setEditError(null);
                  }}
                >
                  {t('users.modals.edit.cancel')}
                </Button>
                <Button onClick={() => void handleSubmitUserUpdate()} disabled={editSubmitting}>
                  {editSubmitting ? t('users.modals.edit.submitting') : t('users.modals.edit.submit')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {successModal ? (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setSuccessModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b border-emerald-100 bg-emerald-50 p-6">
                <CheckCircle2 size={22} className="text-emerald-600" />
                <h3 className="text-xl font-black text-slate-900">{successModal.title}</h3>
              </div>
              <div className="space-y-4 p-6">
                <p className="text-sm font-medium text-slate-600">{successModal.message}</p>

                {successModal.mode === 'student' ? (
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Eleve</p>
                      <p className="text-sm font-bold text-slate-900">{successModal.studentName || '-'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Matricule</p>
                      <p className="text-sm font-black text-[#1e40af]">{successModal.studentCode || 'Auto-genere'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Session</p>
                      <p className="text-sm font-bold text-slate-900">{successModal.sessionName || '-'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Pack</p>
                      <p className="text-sm font-bold text-slate-900">{successModal.trainingTitle || '-'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Facture inscription</p>
                      <p className="text-sm font-bold text-slate-900">{(successModal.registrationFee || 0).toLocaleString()} FCFA</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Facture formation</p>
                      <p className="text-sm font-bold text-slate-900">{(successModal.tuitionFee || 0).toLocaleString()} FCFA</p>
                    </div>
                  </div>
                ) : null}

                {successModal.mode === 'student' && successModal.generatedPassword ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Compte eleve genere</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">Email: {successModal.accountEmail || '-'}</p>
                    <p className="text-sm font-black text-[#1e40af]">Mot de passe: {successModal.generatedPassword}</p>
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 bg-slate-50 p-6">
                {successModal.mode === 'student' ? (
                  <Button
                    variant="outline"
                    onClick={() => void handleGenerateStudentPassword()}
                    disabled={provisioningPassword}
                  >
                    {provisioningPassword ? t('users.modals.success.student.generating') : t('users.modals.success.student.generate_pass')}
                  </Button>
                ) : null}
                <Button onClick={() => setSuccessModal(null)}>{t('users.modals.success.close')}</Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

function tabClass(active: boolean) {
  return cn('rounded-md px-4 py-1.5 text-sm font-medium transition-all', active ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900');
}

function UserAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 font-bold text-blue-700 ring-1 ring-slate-200">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className="absolute inset-0 z-10 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <span className="text-sm">{initial}</span>
    </div>
  );
}
