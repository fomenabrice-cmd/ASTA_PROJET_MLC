import React, { useCallback, useMemo } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  GraduationCap,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { cn, formatFCFA } from '@/src/lib/utils';
import {
  fetchAttendance,
  fetchEnrollments,
  fetchCashTransactionInvoiceData,
  fetchScheduledCourses,
  fetchStudents,
} from '@/src/services/astaService';
import type { AttendanceRecord, EnrollmentRecord, PaymentRecord, ScheduledCourseRecord, StudentRecord } from '@/src/types/asta';
import { User } from '../Auth/types';
import { CashTransactionInvoiceA4 } from '@/src/components/Finance/CashTransactionInvoiceA4';
import { useTranslation } from 'react-i18next';

interface StudentProfileViewProps {
  user: User;
}

interface StudentDashboardData {
  student: StudentRecord | null;
  enrollments: EnrollmentRecord[];
  attendance: AttendanceRecord[];
  schedule: ScheduledCourseRecord[];
}

function sortByNewest<T>(items: T[], getDate: (item: T) => string) {
  return [...items].sort((left, right) => new Date(getDate(right)).getTime() - new Date(getDate(left)).getTime());
}

const StudentProfileView: React.FC<StudentProfileViewProps> = ({ user }) => {
  const { t } = useTranslation();
  const loader = useCallback(async (): Promise<StudentDashboardData> => {
    const [students, enrollments, attendance] = await Promise.all([
      fetchStudents(),
      fetchEnrollments(),
      fetchAttendance(),
    ]);

    const currentStudent =
      students.find((student) => student.profileId === user.id) ||
      students.find((student) => student.email?.trim().toLowerCase() === user.email.trim().toLowerCase()) ||
      null;

    if (!currentStudent) {
      return {
        student: null,
        enrollments: [],
        attendance: [],
        schedule: [],
      };
    }

    const studentEnrollments = sortByNewest(
      enrollments.filter((enrollment) => enrollment.studentId === currentStudent.id),
      (enrollment) => enrollment.enrollmentDate
    );

    const activeEnrollment =
      studentEnrollments.find((enrollment) => enrollment.status === 'in_progress' || enrollment.status === 'enrolled') ||
      studentEnrollments[0];

    const attendanceRows = attendance.filter((row) =>
      studentEnrollments.some((enrollment) => enrollment.id === row.enrollmentId)
    );

    const schedule = activeEnrollment?.sessionId
      ? await fetchScheduledCourses(activeEnrollment.sessionId).catch(() => [])
      : [];

    return {
      student: currentStudent,
      enrollments: studentEnrollments,
      attendance: attendanceRows,
      schedule,
    };
  }, [user.email, user.id]);

  const { data, loading, error } = useAsyncData(loader);
  const [selectedInvoice, setSelectedInvoice] = React.useState<any | null>(null);
  const [loadingInvoiceId, setLoadingInvoiceId] = React.useState<string | null>(null);

  const activeEnrollment = useMemo(() => {
    return (
      data?.enrollments.find((enrollment) => enrollment.status === 'in_progress' || enrollment.status === 'enrolled') ||
      data?.enrollments[0] ||
      null
    );
  }, [data?.enrollments]);

  const registrationPaid = useMemo(() => {
    if (!activeEnrollment) {
      return false;
    }
    return Math.min(activeEnrollment.amountPaid, activeEnrollment.registrationFee) >= activeEnrollment.registrationFee;
  }, [activeEnrollment]);

  const registrationRemaining = useMemo(() => {
    if (!activeEnrollment) {
      return 0;
    }
    return Math.max(activeEnrollment.registrationFee - Math.min(activeEnrollment.amountPaid, activeEnrollment.registrationFee), 0);
  }, [activeEnrollment]);

  const attendanceStats = useMemo(() => {
    const rows = data?.attendance || [];
    const present = rows.filter((row) => row.status === 'present').length;
    const rate = rows.length > 0 ? Math.round((present / rows.length) * 100) : 0;
    return {
      total: rows.length,
      present,
      absent: rows.filter((row) => row.status === 'absent').length,
      rate,
    };
  }, [data?.attendance]);

  const recentPayments = useMemo(() => {
    return sortByNewest<PaymentRecord>(activeEnrollment?.payments || [], (payment) => payment.paymentDate).slice(0, 5);
  }, [activeEnrollment?.payments]);

  const allEnrollmentPayments = useMemo(() => {
    return sortByNewest<PaymentRecord>(activeEnrollment?.payments || [], (payment) => payment.paymentDate);
  }, [activeEnrollment?.payments]);

  const nextCourses = useMemo(() => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    return sortByNewest<ScheduledCourseRecord>(
      (data?.schedule || []).filter((course) => new Date(course.courseDate).getTime() >= todayStart),
      (course) => course.courseDate
    )
      .reverse()
      .slice(0, 4);
  }, [data?.schedule]);

  const financeSummary = useMemo(() => {
    if (!activeEnrollment) {
      return {
        tuitionPaid: 0,
        tuitionRemaining: 0,
      };
    }

    const tuitionPaid = Math.max(activeEnrollment.amountPaid - activeEnrollment.registrationFee, 0);
    return {
      tuitionPaid,
      tuitionRemaining: Math.max(activeEnrollment.balanceDue, 0),
    };
  }, [activeEnrollment]);

  const openInvoice = async (paymentId: string) => {
    setLoadingInvoiceId(paymentId);
    try {
      const payload = await fetchCashTransactionInvoiceData(paymentId);
      setSelectedInvoice(payload);
    } finally {
      setLoadingInvoiceId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-slate-200 bg-white">
        <p className="text-sm font-semibold text-slate-500">{t('student_dashboard.loading')}</p>
      </div>
    );
  }

  if (error) {
    return <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  }

  if (!data?.student) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        {t('student_dashboard.error_link')}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {!registrationPaid && activeEnrollment ? (
        <div className="flex flex-col items-center gap-6 rounded-3xl border-2 border-amber-200 bg-amber-50 p-6 shadow-lg shadow-amber-900/5 md:flex-row">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-500/30">
            <ShieldAlert size={32} />
          </div>
          <div className="flex-1 space-y-1 text-center md:text-left">
            <h2 className="text-xl font-black text-amber-900 tracking-tight">{t('student_dashboard.access_limited')}</h2>
            <p className="font-medium text-amber-700">
              {t('student_dashboard.regularize_fees', { amount: formatFCFA(registrationRemaining) })}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-white px-6 py-3">
            <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-amber-600">{t('student_dashboard.registration_debt')}</p>
            <p className="text-xl font-black text-amber-900">{formatFCFA(registrationRemaining)}</p>
          </div>
        </div>
      ) : null}

      <div className={cn('flex flex-col justify-between gap-6 md:flex-row md:items-center', !registrationPaid && 'opacity-60')}>
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('student_dashboard.title')}</h2>
          <p className="font-medium text-slate-500">
            {t('student_dashboard.welcome', { name: data.student.fullName })}
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1e40af]">
            <GraduationCap size={20} />
          </div>
          <div className="pr-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('student_dashboard.student_code')}</p>
            <p className="text-sm font-black text-slate-900">
              {registrationPaid ? data.student.studentCode || activeEnrollment?.studentCode || t('student_dashboard.generating') : t('student_dashboard.blocked')}
            </p>
          </div>
        </div>
      </div>

      <div className={cn('grid grid-cols-1 gap-8 lg:grid-cols-3', !registrationPaid && 'opacity-60')}>
        <div className="space-y-8 lg:col-span-2">
          <Card className="overflow-hidden border-slate-200 shadow-sm">
            <CardHeader className="bg-[#1e40af] p-8 text-white">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-2xl font-black">{t('student_dashboard.current_training')}</CardTitle>
                  <CardDescription className="font-medium text-blue-100">
                    {activeEnrollment?.trainingTitle || t('student_dashboard.no_active_training')} {activeEnrollment?.sessionName ? `- ${activeEnrollment.sessionName}` : ''}
                  </CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-black">{attendanceStats.rate}%</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{t('student_dashboard.attendance')}</p>
                </div>
              </div>
              <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-white transition-all duration-1000" style={{ width: `${attendanceStats.rate}%` }} />
              </div>
            </CardHeader>
            <CardContent className="space-y-6 p-8">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('student_dashboard.registration_status')}</p>
                  <p className="mt-2 text-lg font-black text-slate-900">
                    {registrationPaid ? t('student_dashboard.status_validated') : t('student_dashboard.status_pending')}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('student_dashboard.global_payment')}</p>
                  <p className="mt-2 text-lg font-black text-slate-900">{activeEnrollment?.paymentStatus || '-'}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('student_dashboard.remaining_to_pay')}</p>
                  <p className="mt-2 text-lg font-black text-slate-900">
                    {activeEnrollment ? formatFCFA(Math.max(activeEnrollment.balanceDue, 0)) : formatFCFA(0)}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-slate-900">
                  <BookOpen size={18} className="text-[#1e40af]" />
                  {t('student_dashboard.next_courses')}
                </h4>
                {nextCourses.length > 0 ? (
                  nextCourses.map((course) => (
                    <div key={course.id} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#1e40af]">
                          <CalendarIcon size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-900">
                            {new Date(course.courseDate).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' })}
                          </p>
                          <p className="text-xs text-slate-500">
                            {course.startTime || '--:--'} - {course.endTime || '--:--'} {course.trainerName ? `• ${course.trainerName}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-slate-500">
                        {course.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                    {t('student_dashboard.no_planned_courses')}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="p-6">
                <CardTitle className="flex items-center gap-2 text-lg font-black">
                  <CalendarIcon size={20} className="text-[#1e40af]" /> {t('student_dashboard.attendance_title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-6 pt-0">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xl font-black text-slate-900">{attendanceStats.rate}%</p>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">{t('student_dashboard.rate')}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xl font-black text-emerald-700">{attendanceStats.present}</p>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">{t('student_dashboard.presents')}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xl font-black text-rose-700">{attendanceStats.absent}</p>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">{t('student_dashboard.absences')}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="p-6">
                <CardTitle className="flex items-center gap-2 text-lg font-black">
                  <Clock size={20} className="text-emerald-600" /> {t('student_dashboard.recent_payments')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-6 pt-0">
                {recentPayments.length > 0 ? (
                  recentPayments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{formatFCFA(payment.amount)}</p>
                        <p className="text-[10px] text-slate-500">
                          {new Date(payment.paymentDate).toLocaleDateString('fr-FR')} • {payment.paymentMethod}
                        </p>
                      </div>
                      <CheckCircle2 size={18} className="text-emerald-600" />
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">{t('student_dashboard.no_recent_payments')}</div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-8">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="p-6">
              <CardTitle className="flex items-center gap-2 text-lg font-black">
                <CreditCard size={20} className="text-amber-600" /> {t('student_dashboard.financial_status')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 p-6 pt-0">
              <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-amber-700">{t('student_dashboard.remaining_to_pay')}</span>
                  <AlertCircle size={16} className="text-amber-600" />
                </div>
                <p className="text-3xl font-black text-amber-900">{formatFCFA(financeSummary.tuitionRemaining)}</p>
                <p className="mt-1 text-[10px] font-medium text-amber-700">
                  {t('student_dashboard.already_paid', { amount: formatFCFA(financeSummary.tuitionPaid + Math.min(activeEnrollment?.amountPaid || 0, activeEnrollment?.registrationFee || 0)) })}
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('student_dashboard.history')}</p>
                {recentPayments.length > 0 ? (
                  recentPayments.map((payment) => (
                    <div key={`history-${payment.id}`} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-600">
                        {payment.notes || t('student_dashboard.installment')} 
                      </span>
                      <span className="font-black text-slate-900">{formatFCFA(payment.amount)}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">{t('student_dashboard.no_history')}</p>
                )}
              </div>

              <Button disabled className="w-full rounded-xl bg-slate-900 py-6 text-[10px] font-bold uppercase tracking-widest hover:bg-black">
                {t('student_dashboard.pay_by_card')}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="p-6">
              <CardTitle className="flex items-center gap-2 text-lg font-black">
                <Download size={20} className="text-slate-400" /> {t('student_dashboard.documents')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-6 pt-0">
              {allEnrollmentPayments.length > 0 ? (
                allEnrollmentPayments.map((payment) => (
                  <button
                    key={`doc-${payment.id}`}
                    onClick={() => void openInvoice(payment.id)}
                    disabled={loadingInvoiceId === payment.id}
                      className="group flex w-full items-center justify-between rounded-xl border border-slate-100 p-3 text-left transition-colors hover:bg-slate-50"
                    >
                      <span className="text-xs font-bold text-slate-600 group-hover:text-[#1e40af]">
                        {t('student_dashboard.receipt_of', { date: new Date(payment.paymentDate).toLocaleDateString('fr-FR') })}
                      </span>
                      <Download size={14} className="text-slate-300 group-hover:text-[#1e40af]" />
                    </button>
                  ))
              ) : (
                <div className="rounded-xl border border-slate-100 p-3 text-sm text-slate-500">
                  {t('student_dashboard.no_documents')}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {selectedInvoice ? <CashTransactionInvoiceA4 data={selectedInvoice} onClose={() => setSelectedInvoice(null)} /> : null}
    </div>
  );
};

export { StudentProfileView };
