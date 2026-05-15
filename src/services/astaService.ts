import { startOfWeek } from 'date-fns';
import { 
  assertSupabaseConfigured, 
  formatSupabaseError, 
  supabase, 
  runQuery, 
  emitAstaDataSync, 
  subscribeAstaDataSync,
  type AstaDataSyncReason 
} from '@/src/lib/supabase';
import { apiRequest } from '@/src/lib/api';
import type {
  AttendanceRecord,
  CashBalanceRecord,
  CashTransactionRecord,
  CertificateRecord,
  DashboardMonthlyRevenuePoint,
  DashboardMetrics,
  DashboardTopTraining,
  DefenseRecord,
  EnrollmentRecord,
  FinanceMonthlyRevenuePoint,
  FinanceOverview,
  FinanceTransaction,
  InternshipRecord,
  PurchaseCourseRecord,
  PaymentRecord,
  PedagogySoftwareRecord,
  PedagogySoftwareStepRecord,
  ProfileRecord,
  RatingFeedbackRecord,
  StaffAttendanceRecord,
  PreRegistrationRecord,
  SessionRecord,
  StudentRecord,
  TrainerRecord,
  TrainingRecord,
  ShopCourse,
  ScheduledCourseRecord,
} from '@/src/types/asta';

function text(value: string | null | undefined) {
  return value || '';
}

function numberValue(value: number | null | undefined) {
  return Number(value || 0);
}

function normalizeEmailValue(value: string | null | undefined) {
  return String(value || '').trim().toLowerCase();
}

export async function assertUserEmailAvailable(
  email?: string,
  exclude?: { profileId?: string; studentId?: string; trainerId?: string }
) {
  const normalizedEmail = normalizeEmailValue(email);
  if (!normalizedEmail) {
    return;
  }

  const [profiles, students, trainers] = await Promise.all([
    runQuery<any[]>(supabase.from('profiles').select('id, full_name, email').eq('email', normalizedEmail), 'Impossible de verifier les profils utilisateurs.'),
    runQuery<any[]>(supabase.from('students').select('id, full_name, email').eq('email', normalizedEmail), 'Impossible de verifier les eleves existants.'),
    runQuery<any[]>(supabase.from('trainers').select('id, full_name, email').eq('email', normalizedEmail), 'Impossible de verifier le personnel existant.'),
  ]);

  const profileConflict = (profiles || []).find((entry) => entry.id !== exclude?.profileId);
  if (profileConflict) {
    throw new Error(`Cet email est deja utilise par ${profileConflict.full_name || profileConflict.email || 'un profil utilisateur'}.`);
  }

  const studentConflict = (students || []).find((entry) => entry.id !== exclude?.studentId);
  if (studentConflict) {
    throw new Error(`Cet email est deja utilise par ${studentConflict.full_name || studentConflict.email || 'un eleve'}.`);
  }

  const trainerConflict = (trainers || []).find((entry) => entry.id !== exclude?.trainerId);
  if (trainerConflict) {
    throw new Error(`Cet email est deja utilise par ${trainerConflict.full_name || trainerConflict.email || 'un membre du personnel'}.`);
  }

  const [preRegs] = await Promise.all([
    runQuery<any[]>(supabase.from('pre_registrations').select('id, full_name, email').eq('email', normalizedEmail).eq('status', 'pending'), 'Impossible de verifier les pre-inscriptions.'),
  ]);

  const preRegConflict = (preRegs || []).find((entry) => entry.id !== exclude?.profileId); // Using profileId as generic exclude ID if needed
  if (preRegConflict) {
    throw new Error(`Une demande de pre-inscription est deja en cours avec cet email pour ${preRegConflict.full_name}.`);
  }
}

function mapTraining(row: any): TrainingRecord {
  return {
    id: row.id,
    title: row.title,
    slug: text(row.slug),
    description: text(row.description),
    category: text(row.category),
    durationValue: Number(row.duration_value || 0),
    durationUnit: row.duration_unit || 'months',
    scheduleText: text(row.schedule_text),
    daysOfWeek: Array.isArray(row.days_of_week) ? row.days_of_week : [],
    registrationFee: numberValue(row.registration_fee),
    tuitionFee: numberValue(row.tuition_fee),
    totalFee: numberValue(row.total_fee),
    isActive: Boolean(row.is_active),
    language: row.language,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPurchaseCourse(row: any): PurchaseCourseRecord {
  return {
    id: row.id,
    centerId: row.center_id,
    title: text(row.title),
    courseType: row.course_type === 'independent' ? 'independent' : 'full',
    priceFcfa: numberValue(row.price_fcfa),
    duration: text(row.duration),
    description: text(row.description),
    software: text(row.software),
    rating: numberValue(row.rating),
    features: Array.isArray(row.features) ? row.features.filter((feature: unknown) => typeof feature === 'string') : [],
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPedagogySoftwareStep(row: any): PedagogySoftwareStepRecord {
  return {
    id: row.id,
    softwareId: row.software_id,
    stepOrder: Number(row.step_order || 0),
    title: text(row.title),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPedagogySoftware(row: any): PedagogySoftwareRecord {
  const steps = Array.isArray(row.pedagogical_software_steps)
    ? row.pedagogical_software_steps.map(mapPedagogySoftwareStep)
    : [];

  return {
    id: row.id,
    name: row.name,
    slug: text(row.slug),
    description: text(row.description),
    isActive: Boolean(row.is_active),
    language: row.language,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    steps: steps.sort((left, right) => left.stepOrder - right.stepOrder),
  };
}

function mapSession(row: any): SessionRecord {
  return {
    id: row.id,
    trainingId: row.training_id,
    trainingTitle: row.trainings?.title,
    trainingSlug: row.trainings?.slug,
    name: row.name,
    startDate: text(row.start_date),
    endDate: text(row.end_date),
    daysOfWeek: Array.isArray(row.days_of_week) ? row.days_of_week : [],
    startTime: text(row.start_time),
    endTime: text(row.end_time),
    maxStudents: Number(row.max_students || 0),
    location: text(row.location),
    preferredSchedule: text(row.preferred_schedule),
    status: row.status,
    notes: text(row.notes),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPreRegistration(row: any): PreRegistrationRecord {
  const address = text(row.address);
  const city = text(row.city);
  const neighborhood = text(row.neighborhood);
  const softwareUsed = Array.isArray(row.software_used)
    ? row.software_used.filter((item: unknown) => typeof item === 'string')
    : [];

  return {
    id: row.id,
    fullName: row.full_name,
    email: text(row.email),
    phone: row.phone,
    gender: text(row.gender),
    dateOfBirth: text(row.date_of_birth),
    address,
    city,
    neighborhood,
    educationLevel: text(row.education_level),
    profession: text(row.profession),
    selectedTrainingId: text(row.selected_training_id),
    selectedSessionId: text(row.selected_session_id),
    selectedTrainingTitle: row.trainings?.title,
    selectedSessionName: row.sessions?.name,
    motivation: text(row.motivation),
    softwareUsed,
    preferredSchedule: text(row.preferred_schedule),
    status: row.status,
    submittedAt: row.submitted_at,
    reviewedAt: text(row.reviewed_at),
    reviewedBy: text(row.reviewed_by),
    reviewNote: text(row.review_note),
    linkedStudentId: text(row.linked_student_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPayment(row: any): PaymentRecord {
  return {
    id: row.id,
    enrollmentId: row.enrollment_id,
    studentId: row.student_id,
    amount: numberValue(row.amount),
    paymentDate: row.payment_date,
    paymentMethod: row.payment_method,
    reference: text(row.reference),
    notes: text(row.notes),
  };
}

function mapDashboardMonthlyRevenuePoint(row: any): DashboardMonthlyRevenuePoint {
  return {
    monthKey: text(row.month_key),
    monthStart: text(row.month_start),
    income: numberValue(row.income),
  };
}

function mapDashboardTopTraining(row: any): DashboardTopTraining {
  return {
    trainingId: row.training_id,
    trainingTitle: text(row.training_title),
    studentsCount: Number(row.students_count || 0),
  };
}

function mapFinanceMonthlyRevenuePoint(row: any): FinanceMonthlyRevenuePoint {
  return {
    monthKey: text(row.month_key),
    monthStart: text(row.month_start),
    income: numberValue(row.income),
    expenses: numberValue(row.expenses),
    net: numberValue(row.net),
  };
}

function mapFinanceTransaction(row: any): FinanceTransaction {
  return {
    paymentId: row.payment_id,
    paymentDate: row.payment_date,
    amount: numberValue(row.amount),
    paymentMethod: text(row.payment_method),
    reference: text(row.reference),
    notes: text(row.notes),
    enrollmentId: row.enrollment_id,
    studentId: row.student_id,
    studentName: text(row.student_name),
    studentCode: text(row.student_code),
    trainingTitle: text(row.training_title),
    sessionName: text(row.session_name),
  };
}

function mapShopCourse(row: any): ShopCourse {
  return {
    id: row.id,
    centerId: row.center_id,
    title: text(row.title),
    slug: text(row.slug),
    shortDescription: text(row.short_description),
    fullDescription: text(row.full_description),
    priceFcfa: numberValue(row.price_fcfa),
    isActive: Boolean(row.is_active),
    isVisibleInShop: Boolean(row.is_visible_in_shop),
    thumbnailUrl: text(row.thumbnail_url),
    category: text(row.category),
    durationLabel: text(row.duration_label),
    levelLabel: text(row.level_label),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEnrollment(row: any): EnrollmentRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    studentProfileId: row.students?.profile_id || undefined,
    studentCode: row.students?.student_code,
    studentName: row.students?.full_name,
    studentEmail: row.students?.email,
    studentPhone: row.students?.phone,
    trainingId: row.training_id,
    sessionId: row.session_id,
    enrollmentDate: row.enrollment_date,
    status: row.status,
    registrationFee: numberValue(row.registration_fee),
    tuitionFee: numberValue(row.tuition_fee),
    discountAmount: numberValue(row.discount_amount),
    finalAmount: numberValue(row.final_amount),
    amountPaid: numberValue(row.amount_paid),
    balanceDue: numberValue(row.balance_due),
    paymentStatus: row.payment_status,
    trainingTitle: row.trainings?.title,
    trainingDurationValue: Number(row.trainings?.duration_value || 0),
    trainingDurationUnit: row.trainings?.duration_unit || 'months',
    sessionName: row.sessions?.name,
    payments: Array.isArray(row.payments) ? row.payments.map(mapPayment) : [],
  };
}

function mapStudent(row: any): StudentRecord {
  return {
    id: row.id,
    profileId: row.profile_id || undefined,
    studentCode: text(row.student_code),
    fullName: row.full_name,
    email: text(row.email),
    phone: text(row.phone),
    gender: text(row.gender),
    dateOfBirth: text(row.date_of_birth),
    address: text(row.address),
    city: text(row.city),
    neighborhood: text(row.neighborhood),
    niu: text(row.niu),
    educationLevel: text(row.education_level),
    latestDiploma: text(row.latest_diploma),
    profession: text(row.profession),
    bio: text(row.bio),
    status: row.status,
    sourcePreRegistrationId: text(row.source_pre_registration_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    enrollments: Array.isArray(row.enrollments) ? row.enrollments.map(mapEnrollment) : [],
  };
}

function mapAttendance(row: any): AttendanceRecord {
  return {
    id: row.id,
    enrollmentId: row.enrollment_id,
    sessionId: row.session_id,
    courseId: row.course_id,
    attendanceDate: row.attendance_date,
    status: row.status,
    note: text(row.note),
  };
}

function mapTrainer(row: any): TrainerRecord {
  return {
    id: row.id,
    profileId: row.profile_id || undefined,
    fullName: row.full_name,
    email: text(row.email),
    phone: text(row.phone),
    specialty: text(row.specialty),
    bio: text(row.bio),
    hourlyRate: numberValue(row.hourly_rate),
    percentRate: numberValue(row.percent_rate),
    isActive: Boolean(row.is_active),
  };
}

function mapProfile(row: any): ProfileRecord {
  const normalizedRole = row.role === 'superadmin' ? 'superadmin' : row.role === 'trainer' ? 'trainer' : row.role === 'secretary' ? 'secretary' : row.role === 'admin' ? 'admin' : 'student';
  return {
    id: row.id,
    fullName: text(row.full_name),
    email: text(row.email),
    phone: text(row.phone),
    role: normalizedRole,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    avatarPath: text(row.avatar_path) || undefined,
  };
}

function mapRatingFeedback(row: any): RatingFeedbackRecord {
  return {
    id: row.id,
    fromEntityType: row.from_entity_type,
    fromEntityId: row.from_entity_id,
    toEntityType: row.to_entity_type,
    toEntityId: row.to_entity_id,
    ratingType: row.rating_type,
    criteria: (row.criteria || {}) as Record<string, number>,
    comment: text(row.comment),
    postedAt: row.posted_at,
    createdBy: row.created_by || null,
  };
}

function mapStaffAttendance(row: any): StaffAttendanceRecord {
  return {
    id: row.id,
    attendanceDate: row.attendance_date,
    courseId: row.course_id,
    profileId: row.profile_id || null,
    trainerId: row.trainer_id || null,
    fullName: row.profiles?.full_name || row.trainers?.full_name || 'Personnel',
    status: row.status,
    arrivalTime: text(row.arrival_time),
    departureTime: text(row.departure_time),
    observations: text(row.observations),
  };
}

function mapScheduledCourse(row: any): ScheduledCourseRecord {
  return {
    id: row.id,
    sessionId: row.session_id,
    sessionName: row.sessions?.name,
    trainingTitle: row.sessions?.trainings?.title,
    courseDate: row.course_date,
    startTime: text(row.start_time),
    endTime: text(row.end_time),
    trainerId: row.trainer_id,
    trainerName: row.profiles?.full_name,
    status: row.status,
    actualStartTime: text(row.actual_start_time),
    actualEndTime: text(row.actual_end_time),
    notes: text(row.notes),
    centerId: row.center_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInternship(row: any): InternshipRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    sessionId: text(row.session_id),
    companyName: text(row.company_name),
    supervisorName: text(row.supervisor_name),
    supervisorPhone: text(row.supervisor_phone),
    startDate: text(row.start_date),
    endDate: text(row.end_date),
    status: row.status,
    note: text(row.note),
  };
}

function mapDefense(row: any): DefenseRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    sessionId: text(row.session_id),
    scheduledDate: text(row.scheduled_date),
    scheduledTime: text(row.scheduled_time),
    juryMembers: Array.isArray(row.jury_members) ? row.jury_members : [],
    ranking: row.ranking ?? null,
    result: row.result ?? null,
    notes: text(row.notes),
  };
}

function mapCertificate(row: any): CertificateRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    sessionId: text(row.session_id),
    certificateNumber: text(row.certificate_number),
    issueDate: text(row.issue_date),
    status: row.status,
    pdfUrl: text(row.pdf_url),
  };
}

function mapCashTransaction(row: any): CashTransactionRecord {
  return {
    id: row.id,
    centerId: row.center_id,
    type: row.type,
    amount: Number(row.amount || 0),
    label: row.label || '',
    category: row.category || '',
    paymentMethod: row.payment_method || '',
    reference: row.reference || '',
    personName: row.person_name || '',
    note: row.note || '',
    status: row.status || 'pending',
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCashBalance(row: any): CashBalanceRecord {
  return {
    id: row.id,
    centerId: row.center_id,
    balance: Number(row.balance || 0),
    updatedAt: row.updated_at,
  };
}


export async function createPrivilegedProfileUser(input: {
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'secretary' | 'trainer' | 'student';
}) {
  assertSupabaseConfigured();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(formatSupabaseError(sessionError, 'Session administrateur indisponible.'));
  }

  if (!session?.access_token) {
    throw new Error('Session administrateur requise pour creer ce compte.');
  }

  const response = await fetch('/api/supabase/users/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone || null,
      role: input.role,
    }),
  });

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.error || payload?.details || 'Impossible de creer le compte admin/secretaire.';
    throw new Error(message);
  }

  return payload;
}

export async function fetchDashboardMetrics(): Promise<DashboardMetrics> {
  const [data, preRegWeekly] = await Promise.all([
    runQuery(supabase.rpc('get_dashboard_metrics'), 'Impossible de charger le tableau de bord.'),
    supabase.from('pre_registrations')
      .select('id', { count: 'exact', head: true })
      .gte('submitted_at', startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString())
  ]);

  return {
    totalStudents: Number((data as any)?.totalStudents || 0),
    pendingPreRegistrations: Number((data as any)?.pendingPreRegistrations || 0),
    activeTrainings: Number((data as any)?.activeTrainings || 0),
    openSessions: Number((data as any)?.openSessions || 0),
    totalPayments: Number((data as any)?.totalPayments || 0),
    globalBalanceDue: Number((data as any)?.globalBalanceDue || 0),
    scheduledDefenses: Number((data as any)?.scheduledDefenses || 0),
    issuedCertificates: Number((data as any)?.issuedCertificates || 0),
    totalStaff: Number((data as any)?.totalStaff || 0),
    newPreRegistrationsThisWeek: Number(preRegWeekly.count || 0),
  };
}

export async function fetchDashboardMonthlyRevenue(months = 6): Promise<DashboardMonthlyRevenuePoint[]> {
  const data = await runQuery(
    supabase.rpc('get_dashboard_monthly_revenue', { p_months: months }),
    'Impossible de charger les revenus du tableau de bord.'
  );
  return ((data as any[]) || []).map(mapDashboardMonthlyRevenuePoint);
}

export async function fetchDashboardTopTrainings(limit = 6): Promise<DashboardTopTraining[]> {
  const data = await runQuery(
    supabase.rpc('get_dashboard_top_trainings', { p_limit: limit }),
    'Impossible de charger le top des formations.'
  );
  return ((data as any[]) || []).map(mapDashboardTopTraining);
}

export async function fetchTrainings() {
  const data = await runQuery(supabase.from('trainings').select('*').order('title'), 'Impossible de charger les formations.');
  return ((data as any[]) || []).map(mapTraining);
}

export async function fetchPurchaseCourses(activeOnly = true) {
  let query = supabase.from('purchase_courses').select('*').order('created_at', { ascending: false });
  if (activeOnly) {
    query = query.eq('is_active', true);
  }
  const data = await runQuery(query, 'Impossible de charger les cours du catalogue.');
  return ((data as any[]) || []).map(mapPurchaseCourse);
}

export async function savePurchaseCourse(input: {
  id?: string;
  title: string;
  courseType: 'full' | 'independent';
  priceFcfa: number;
  duration?: string;
  description?: string;
  software?: string;
  rating?: number;
  features?: string[];
  isActive?: boolean;
}) {
  const payload = {
    title: input.title.trim(),
    course_type: input.courseType,
    price_fcfa: Math.max(0, Number(input.priceFcfa || 0)),
    duration: input.duration?.trim() || null,
    description: input.description?.trim() || null,
    software: input.software?.trim() || null,
    rating: Number(input.rating || 0),
    features: (input.features || []).map((feature) => feature.trim()).filter(Boolean),
    is_active: input.isActive ?? true,
  };

  const query = input.id
    ? supabase.from('purchase_courses').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('purchase_courses').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d enregistrer ce cours.');
  return mapPurchaseCourse(data);
}

export async function deletePurchaseCourse(courseId: string) {
  await runQuery(supabase.from('purchase_courses').delete().eq('id', courseId), 'Impossible de supprimer ce cours.');
}

export async function saveTraining(input: Partial<TrainingRecord> & { title: string }) {
  const payload = {
    title: input.title,
    slug: input.slug || null,
    description: input.description || null,
    category: input.category || null,
    duration_value: input.durationValue || null,
    duration_unit: input.durationUnit || null,
    schedule_text: input.scheduleText || null,
    days_of_week: input.daysOfWeek || [],
    registration_fee: input.registrationFee || 0,
    tuition_fee: input.tuitionFee || 0,
    is_active: input.isActive ?? true,
    language: input.language || null,
  };

  const query = input.id
    ? supabase.from('trainings').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('trainings').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d’enregistrer la formation.');
  return mapTraining(data);
}

export async function deleteTraining(trainingId: string) {
  await runQuery(
    supabase.from('trainings').delete().eq('id', trainingId),
    'Impossible de supprimer la formation.'
  );
}

export async function fetchPedagogySoftwares() {
  const data = await runQuery(
    supabase
      .from('pedagogical_softwares')
      .select('*, pedagogical_software_steps(*)')
      .order('name', { ascending: true }),
    'Impossible de charger la bibliotheque de logiciels.'
  );
  return ((data as any[]) || []).map(mapPedagogySoftware);
}

export async function savePedagogySoftware(input: {
  id?: string;
  name: string;
  description?: string;
  isActive?: boolean;
  steps?: string[];
}) {
  const payload = {
    name: input.name,
    description: input.description || null,
    is_active: input.isActive ?? true,
    language: input.language || null,
  };

  const query = input.id
    ? supabase.from('pedagogical_softwares').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('pedagogical_softwares').insert(payload).select('*').single();

  const softwareRow = await runQuery<any>(query, 'Impossible d\'enregistrer le logiciel pedagogique.');
  const softwareId = softwareRow.id as string;

  if (input.steps) {
    await runQuery(
      supabase.from('pedagogical_software_steps').delete().eq('software_id', softwareId),
      'Impossible de mettre a jour les etapes du logiciel.'
    );

    const validSteps = input.steps.map((step) => step.trim()).filter(Boolean);
    if (validSteps.length > 0) {
      await runQuery(
        supabase.from('pedagogical_software_steps').insert(
          validSteps.map((step, index) => ({
            software_id: softwareId,
            step_order: index + 1,
            title: step,
          }))
        ),
        'Impossible d\'enregistrer les etapes du logiciel.'
      );
    }
  }

  const withSteps = await runQuery(
    supabase
      .from('pedagogical_softwares')
      .select('*, pedagogical_software_steps(*)')
      .eq('id', softwareId)
      .single(),
    'Impossible de relire le logiciel pedagogique.'
  );

  return mapPedagogySoftware(withSteps);
}

export async function deletePedagogySoftware(softwareId: string) {
  await runQuery(
    supabase.from('pedagogical_softwares').delete().eq('id', softwareId),
    'Impossible de supprimer le logiciel.'
  );
}

export async function fetchTrainingSoftwareLinks() {
  const data = await runQuery(
    supabase.from('training_softwares').select('training_id, software_id'),
    'Impossible de charger les liaisons pack-logiciel.'
  );
  return (data as Array<{ training_id: string; software_id: string }>) || [];
}

export async function setTrainingSoftwareLink(trainingId: string, softwareId: string, enabled: boolean) {
  if (enabled) {
    await runQuery(
      supabase
        .from('training_softwares')
        .upsert({ training_id: trainingId, software_id: softwareId }, { onConflict: 'training_id,software_id' }),
      'Impossible d\'associer le logiciel au pack.'
    );
    return;
  }

  await runQuery(
    supabase.from('training_softwares').delete().eq('training_id', trainingId).eq('software_id', softwareId),
    'Impossible de retirer le logiciel du pack.'
  );
}

export async function fetchSessions() {
  const data = await runQuery(
    supabase.from('sessions').select('*, trainings(title, slug)').order('start_date', { ascending: false }),
    'Impossible de charger les sessions.'
  );
  return ((data as any[]) || []).map(mapSession);
}

export async function saveSession(input: Partial<SessionRecord> & { trainingId: string; name: string }) {
  const payload = {
    training_id: input.trainingId,
    name: input.name,
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    days_of_week: input.daysOfWeek || [],
    start_time: input.startTime || null,
    end_time: input.endTime || null,
    max_students: input.maxStudents || 15,
    location: input.location || null,
    preferred_schedule: input.preferredSchedule || null,
    status: input.status || 'draft',
    notes: input.notes || null,
  };

  const query = input.id
    ? supabase.from('sessions').update(payload).eq('id', input.id).select('*, trainings(title, slug)').single()
    : supabase.from('sessions').insert(payload).select('*, trainings(title, slug)').single();

  const data = await runQuery(query, 'Impossible d’enregistrer la session.');
  return mapSession(data);
}

export async function fetchPreRegistrations() {
  const data = await runQuery(
    supabase.from('pre_registrations').select('*, trainings(title), sessions(name)').order('submitted_at', { ascending: false }),
    'Impossible de charger les pre-inscriptions.'
  );
  return ((data as any[]) || []).map(mapPreRegistration);
}

export async function createPreRegistration(input: Partial<PreRegistrationRecord> & { fullName: string; phone: string }) {
  // PRIORITÉ : Sync to Google Sheet first (Fire and forget but started early)
  const gsheetUrl = import.meta.env.VITE_GOOGLE_SHEET_WEBAPP_URL;
  if (gsheetUrl) {
    fetch(gsheetUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        city: input.city,
        neighborhood: input.neighborhood,
        pack: input.selectedTrainingId, // On utilise l'ID car on n'a pas encore le titre via Supabase
        source: 'internal_admin_priority',
      }),
    }).catch((err) => console.error('[GSheet Sync Error]', err));
  }

  const data = await runQuery(
    supabase
      .from('pre_registrations')
      .insert({
        full_name: input.fullName,
        email: input.email || null,
        phone: input.phone,
        gender: input.gender || null,
        date_of_birth: input.dateOfBirth || null,
        address: input.address || null,
        city: input.city || null,
        neighborhood: input.neighborhood || null,
        education_level: input.educationLevel || null,
        profession: input.profession || null,
        selected_training_id: input.selectedTrainingId || null,
        selected_session_id: input.selectedSessionId || null,
        motivation: input.motivation || null,
        software_used: input.softwareUsed || [],
        status: 'pending',
      })
      .select('*, trainings(title), sessions(name)')
      .single(),
    'Impossible d’enregistrer la pre-inscription.'
  );

  return mapPreRegistration(data);
}

export async function approvePreRegistration(preRegistrationId: string, reviewNote = '') {
  const data = await runQuery(
    supabase.rpc('approve_pre_registration', {
      p_pre_registration_id: preRegistrationId,
      p_review_note: reviewNote,
      p_create_student: true,
      p_create_enrollment: true,
    }),
    'Impossible d’accepter la pre-inscription.'
  );

  const result = data?.[0] || { out_student_id: null, out_enrollment_id: null };
  const student_id = result.out_student_id || result.student_id;

  if (student_id) {
    const { error: linkError } = await supabase
      .from('pre_registrations')
      .update({ linked_student_id: student_id, updated_at: new Date().toISOString() })
      .eq('id', preRegistrationId);

    if (linkError) {
      const details = String(linkError.message || '').toLowerCase();
      const canIgnoreMissingColumn =
        details.includes('linked_student_id') && (details.includes('does not exist') || details.includes('column'));
      if (!canIgnoreMissingColumn) {
        throw new Error(formatSupabaseError(linkError, "Pre-inscription acceptee mais liaison eleve impossible."));
      }
    }
  }

  emitAstaDataSync('pre_registration_approved');
  return result;
}

export async function rejectPreRegistration(preRegistrationId: string, reviewNote = '') {
  await runQuery(
    supabase.rpc('reject_pre_registration', {
      p_pre_registration_id: preRegistrationId,
      p_review_note: reviewNote,
    }),
    'Impossible de rejeter la pre-inscription.'
  );
  emitAstaDataSync('pre_registration_rejected');
}

export async function fetchStudents() {
  const data = await runQuery(
    supabase
      .from('students')
      .select('*, enrollments(*, trainings(title), sessions(name), payments(*))')
      .order('created_at', { ascending: false }),
    'Impossible de charger les eleves.'
  );
  return ((data as any[]) || []).map(mapStudent);
}

export async function fetchEnrollments() {
  const data = await runQuery(
    supabase
      .from('enrollments')
      .select('*, trainings(title, duration_value, duration_unit), sessions(name), students(student_code, full_name, email, phone), payments(*)')
      .order('created_at', { ascending: false }),
    'Impossible de charger les inscriptions.'
  );
  return ((data as any[]) || []).map(mapEnrollment);
}

export async function fetchEnrollmentsForFinance() {
  const data = await runQuery(
    supabase
      .from('enrollments')
      .select('*, trainings(title, duration_value, duration_unit), sessions(name, start_date, end_date, preferred_schedule), students(profile_id, student_code, full_name, email, phone)')
      .order('created_at', { ascending: false }),
    'Impossible de charger les inscriptions finance.'
  );
  return ((data as any[]) || []).map(mapEnrollment);
}

export async function saveEnrollment(input: {
  id?: string;
  studentId: string;
  trainingId: string;
  sessionId: string;
  centerId?: string;
  registrationFee?: number;
  tuitionFee?: number;
  discountAmount?: number;
  status?: EnrollmentRecord['status'];
}) {
  const payload: any = {
    student_id: input.studentId,
    training_id: input.trainingId,
    session_id: input.sessionId,
    registration_fee: input.registrationFee || 0,
    tuition_fee: input.tuitionFee || 0,
    discount_amount: input.discountAmount || 0,
    status: input.status || 'enrolled',
  };

  if (input.centerId) {
    payload.center_id = input.centerId;
  }

  const query = input.id
    ? supabase
        .from('enrollments')
        .update(payload)
        .eq('id', input.id)
        .select('*, trainings(title, duration_value, duration_unit), sessions(name), students(student_code, full_name, email, phone), payments(*)')
        .single()
    : supabase
        .from('enrollments')
        .insert(payload)
        .select('*, trainings(title, duration_value, duration_unit), sessions(name), students(student_code, full_name, email, phone), payments(*)')
        .single();

  const data = await runQuery(query, 'Impossible d’enregistrer l’inscription.');
  emitAstaDataSync('enrollment_created');
  return mapEnrollment(data);
}

export async function deleteEnrollment(enrollmentId: string) {
  await runQuery(
    supabase.from('enrollments').delete().eq('id', enrollmentId),
    'Impossible de retirer l eleve de la session.'
  );
  emitAstaDataSync('enrollment_deleted');
}

export async function recordPayment(input: {
  enrollmentId: string;
  amount: number;
  paymentMethod: PaymentRecord['paymentMethod'];
  reference?: string;
  notes?: string;
}) {
  await runQuery(
    supabase.rpc('record_payment', {
      p_enrollment_id: input.enrollmentId,
      p_amount: input.amount,
      p_payment_method: input.paymentMethod,
      p_reference: input.reference || null,
      p_notes: input.notes || null,
    }),
    'Impossible d’enregistrer le paiement.'
  );
  emitAstaDataSync('payment_recorded');
}

export async function fetchFinanceOverview(): Promise<FinanceOverview> {
  const data = await runQuery(supabase.rpc('get_finance_overview'), 'Impossible de charger la synthese finance.');
  return {
    totalInvoiced: Number((data as any)?.totalInvoiced || 0),
    totalCollected: Number((data as any)?.totalCollected || 0),
    totalBalanceDue: Number((data as any)?.totalBalanceDue || 0),
    paidCount: Number((data as any)?.paidCount || 0),
    pendingCount: Number((data as any)?.pendingCount || 0),
  };
}

export async function fetchFinanceMonthlyRevenue(months = 6): Promise<FinanceMonthlyRevenuePoint[]> {
  const data = await runQuery(
    supabase.rpc('get_finance_monthly_revenue', { p_months: months }),
    'Impossible de charger les revenus mensuels finance.'
  );
  return ((data as any[]) || []).map(mapFinanceMonthlyRevenuePoint);
}

export async function fetchFinanceRecentTransactions(limit = 20): Promise<FinanceTransaction[]> {
  const data = await runQuery(
    supabase.rpc('get_finance_recent_transactions', { p_limit: limit }),
    'Impossible de charger le journal des transactions.'
  );
  return ((data as any[]) || []).map(mapFinanceTransaction);
}

export async function fetchCashTransactionInvoiceData(paymentId: string) {
  assertSupabaseConfigured();

  // 1. Fetch the specific payment
  const { data: payment, error: paymentError } = await supabase
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .single();

  if (paymentError) {
    throw new Error(formatSupabaseError(paymentError, 'Impossible de charger la transaction.'));
  }

  // 2. Fetch enrollment with related data
  const { data: enrollment, error: enrollmentError } = await supabase
    .from('enrollments')
    .select('*, trainings(title, registration_fee, tuition_fee, total_fee), sessions(name), students(*), payments(*)')
    .eq('id', payment.enrollment_id)
    .single();

  if (enrollmentError) {
    throw new Error(formatSupabaseError(enrollmentError, 'Impossible de charger les details de l inscription.'));
  }

  const mappedEnrollment = mapEnrollment(enrollment);
  const mappedPayment = mapPayment(payment);
  const student = mapStudent(enrollment.students);
  const allPayments = (enrollment.payments || []).map(mapPayment).sort((a, b) => 
    new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
  );

  // Calculate summary up to this transaction
  const paymentsBeforeAndIncluding = allPayments.filter(p => 
    new Date(p.paymentDate).getTime() <= new Date(mappedPayment.paymentDate).getTime()
  );
  
  const amountPaidBefore = paymentsBeforeAndIncluding
    .filter(p => p.id !== mappedPayment.id)
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    transaction: mappedPayment,
    enrollment: mappedEnrollment,
    student,
    allPayments,
    summary: {
      totalDue: mappedEnrollment.finalAmount,
      paidBefore: amountPaidBefore,
      paidNow: mappedPayment.amount,
      balanceAfter: Math.max(mappedEnrollment.finalAmount - (amountPaidBefore + mappedPayment.amount), 0),
    }
  };
}

export async function fetchAttendance(sessionId?: string, attendanceDate?: string, courseId?: string) {
  let query = supabase.from('attendance').select('*').order('attendance_date', { ascending: false });
  if (sessionId) {
    query = query.eq('session_id', sessionId);
  }
  if (attendanceDate) {
    query = query.eq('attendance_date', attendanceDate);
  }
  if (courseId) {
    query = query.eq('course_id', courseId);
  }
  const data = await runQuery(query, 'Impossible de charger les presences.');
  return ((data as any[]) || []).map(mapAttendance);
}

export async function upsertAttendance(input: {
  enrollmentId: string;
  sessionId: string;
  attendanceDate: string;
  courseId?: string | null;
  status: AttendanceRecord['status'];
  note?: string;
}) {
  const data = await runQuery(
    supabase
      .from('attendance')
      .upsert(
        {
          enrollment_id: input.enrollmentId,
          session_id: input.sessionId,
          course_id: input.courseId || null,
          attendance_date: input.attendanceDate,
          status: input.status,
          note: input.note || null,
        },
        { onConflict: 'enrollment_id,attendance_date,course_id' }
      )
      .select('*')
      .single(),
    'Impossible d’enregistrer la presence.'
  );
  return mapAttendance(data);
}

export async function fetchTrainers() {
  const data = await runQuery(supabase.from('trainers').select('*').order('full_name'), 'Impossible de charger les formateurs.');
  return ((data as any[]) || []).map(mapTrainer);
}

export async function fetchProfiles() {
  const data = await runQuery(
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    'Impossible de charger les profils utilisateurs.'
  );
  return ((data as any[]) || []).map(mapProfile);
}

export async function updateUserPresence() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error || !session?.user?.id) return;

  await supabase
    .from('profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', session.user.id);
}

async function getAuthUserId() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error) {
    throw new Error(formatSupabaseError(error, 'Session utilisateur indisponible.'));
  }
  if (!session?.user?.id) {
    throw new Error('Aucun utilisateur connecte.');
  }
  return session.user.id;
}

const PROFILE_PHOTO_BUCKET = 'profile-photos';

function getFileExtension(filename: string) {
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : 'jpg';
}

async function getAvatarUrl(path?: string | null) {
  if (!path) {
    return undefined;
  }

  const { data, error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).createSignedUrl(path, 60 * 60);
  if (error) {
    console.warn('[profile-photo] signed url generation failed', error);
    return undefined;
  }

  return data?.signedUrl;
}

export async function fetchMyProfile() {
  const userId = await getAuthUserId();
  const data = await runQuery(
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    'Impossible de charger votre profil.'
  );
  if (!data) {
    return null;
  }
  const mapped = mapProfile(data);
  return {
    ...mapped,
    avatarUrl: await getAvatarUrl(mapped.avatarPath),
  };
}

export async function uploadMyProfileAvatar(file: File) {
  const userId = await getAuthUserId();
  const extension = getFileExtension(file.name);
  const path = `${userId}/avatar-${Date.now()}.${extension}`;

  const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).upload(path, file, {
    upsert: true,
    contentType: file.type || 'image/jpeg',
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible d envoyer votre photo de profil.'));
  }

  return {
    path,
    url: await getAvatarUrl(path),
  };
}

export async function updateMyProfile(input: {
  fullName?: string;
  phone?: string;
  avatarPath?: string | null;
  dateOfBirth?: string;
  city?: string;
  neighborhood?: string;
  niu?: string;
  latestDiploma?: string;
  bio?: string;
}) {
  const userId = await getAuthUserId();
  const data = await runQuery(
    supabase
      .from('profiles')
      .update({
        full_name: input.fullName || null,
        phone: input.phone || null,
        avatar_path: input.avatarPath || null,
      })
      .eq('id', userId)
      .select('*')
      .single(),
    'Impossible de mettre a jour votre profil.'
  );

  const { data: studentLink } = await supabase
    .from('students')
    .select('id')
    .eq('profile_id', userId)
    .maybeSingle();

  if (studentLink?.id) {
    await runQuery(
      supabase
        .from('students')
        .update({
          full_name: input.fullName || null,
          phone: input.phone || null,
          date_of_birth: input.dateOfBirth || null,
          city: input.city || null,
          neighborhood: input.neighborhood || null,
          niu: input.niu || null,
          latest_diploma: input.latestDiploma || null,
          bio: input.bio || null,
        })
        .eq('id', studentLink.id),
      'Impossible de mettre a jour les informations eleve.'
    );
  }

  const mapped = mapProfile(data);
  return {
    ...mapped,
    avatarUrl: await getAvatarUrl(input.avatarPath || mapped.avatarPath),
  };
}

export async function updateMyPassword(nextPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: nextPassword });
  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de modifier le mot de passe.'));
  }
}

export async function fetchMyStaffNotes(limit = 20) {
  const userId = await getAuthUserId();
  const data = await runQuery(
    supabase
      .from('staff_attendance')
      .select('id, attendance_date, observations, status')
      .eq('profile_id', userId)
      .not('observations', 'is', null)
      .order('attendance_date', { ascending: false })
      .limit(limit),
    'Impossible de charger vos notes personnelles.'
  );

  return ((data as any[]) || [])
    .filter((row) => (row.observations || '').trim().length > 0)
    .map((row) => ({
      id: row.id as string,
      date: row.attendance_date as string,
      text: row.observations as string,
      status: row.status as string,
    }));
}

export async function fetchFeedbackRatings() {
  const data = await runQuery(
    supabase.from('feedback_ratings').select('*').order('posted_at', { ascending: false }),
    'Impossible de charger les feedbacks.'
  );
  return ((data as any[]) || []).map(mapRatingFeedback);
}

export async function createFeedbackRating(input: {
  fromEntityType: RatingFeedbackRecord['fromEntityType'];
  fromEntityId: string;
  toEntityType: RatingFeedbackRecord['toEntityType'];
  toEntityId: string;
  ratingType: RatingFeedbackRecord['ratingType'];
  criteria: Record<string, number>;
  comment?: string;
}) {
  const userId = await getAuthUserId();
  const data = await runQuery(
    supabase
      .from('feedback_ratings')
      .insert({
        from_entity_type: input.fromEntityType,
        from_entity_id: input.fromEntityId,
        to_entity_type: input.toEntityType,
        to_entity_id: input.toEntityId,
        rating_type: input.ratingType,
        criteria: input.criteria,
        comment: input.comment || null,
        created_by: userId,
      })
      .select('*')
      .single(),
    'Impossible d enregistrer le feedback.'
  );
  return mapRatingFeedback(data);
}

export async function createStudentUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  educationLevel?: string;
  profession?: string;
}) {
  await assertUserEmailAvailable(input.email);
  const data = await runQuery(
    supabase
      .from('students')
      .insert({
        full_name: input.fullName,
        email: input.email || null,
        phone: input.phone || null,
        education_level: input.educationLevel || null,
        profession: input.profession || null,
        status: 'active',
      })
      .select('*')
      .single(),
    'Impossible de creer l eleve.'
  );
  return mapStudent(data);
}

export async function createTrainerUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  specialty?: string;
}) {
  await assertUserEmailAvailable(input.email);
  const data = await runQuery(
    supabase
      .from('trainers')
      .insert({
        full_name: input.fullName,
        email: input.email || null,
        phone: input.phone || null,
        specialty: input.specialty || null,
        is_active: true,
      })
      .select('*')
      .single(),
    'Impossible de creer le formateur.'
  );
  return mapTrainer(data);
}

export async function provisionStaffAccount(input: { userId?: string; trainerId?: string; password?: string }) {
  assertSupabaseConfigured();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(formatSupabaseError(sessionError, 'Session administrateur indisponible.'));
  }

  if (!session?.access_token) {
    throw new Error('Session administrateur requise pour provisionner le compte personnel.');
  }

  const response = await fetch('/api/supabase/users/provision-credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      userId: input.userId || null,
      trainerId: input.trainerId || null,
      password: input.password || null,
    }),
  });

  let payload: any = null;
  try {
    payload = await response.json();
  } catch (e) {
    throw new Error(`Erreur lors de la lecture de la reponse du serveur: ${response.statusText}`);
  }

  if (!response.ok) {
    throw new Error(payload?.error || payload?.details || `Erreur serveur (${response.status})`);
  }

  return {
    ok: true,
    userId: payload.userId as string,
    email: payload.email as string,
    password: payload.password as string,
  };
}

export async function provisionStudentAccount(input: { studentId: string; password?: string }) {
  assertSupabaseConfigured();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(formatSupabaseError(sessionError, 'Session administrateur indisponible.'));
  }

  if (!session?.access_token) {
    throw new Error('Session administrateur requise pour provisionner le compte eleve.');
  }

  const response = await fetch('/api/supabase/students/provision-account', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      studentId: input.studentId,
      password: input.password || null,
    }),
  });

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.error || payload?.details || 'Impossible de generer le compte de connexion eleve.';
    throw new Error(message);
  }

  return payload as {
    ok: true;
    userId: string;
    studentId: string;
    email: string;
    password: string;
    created: boolean;
  };
}

export async function adminUpdateUserProfile(input: {
  targetType: 'profile' | 'student' | 'trainer';
  targetId: string;
  fullName: string;
  email: string;
  phone?: string;
  role?: 'admin' | 'secretary' | 'trainer' | 'student';
  formation?: string;
  status: 'active' | 'inactive';
  confirmPassword?: string;
  newPassword?: string;
}) {
  assertSupabaseConfigured();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(formatSupabaseError(sessionError, 'Session administrateur indisponible.'));
  }

  if (!session?.access_token) {
    throw new Error('Session administrateur requise pour modifier le profil utilisateur.');
  }

  const response = await fetch('/api/supabase/users/admin-update', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      targetType: input.targetType,
      targetId: input.targetId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone || null,
      role: input.role,
      formation: input.formation || null,
      status: input.status,
      confirmPassword: input.confirmPassword || '',
      newPassword: input.newPassword || null,
    }),
  });

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(payload?.error || payload?.details || 'Impossible de modifier le profil utilisateur.');
  }

  emitAstaDataSync('generic');
  return payload as {
    ok: true;
    targetType: 'profile' | 'student' | 'trainer';
    targetId: string;
    email: string;
  };
}

export async function fetchStaffAttendance(attendanceDate?: string, courseId?: string) {
  let query = supabase.from('staff_attendance').select('*, profiles!staff_attendance_profile_id_fkey(full_name), trainers(full_name)').order('created_at', { ascending: true });
  if (attendanceDate) {
    query = query.eq('attendance_date', attendanceDate);
  }
  if (courseId) {
    query = query.eq('course_id', courseId);
  }
  const data = await runQuery(query, 'Impossible de charger le pointage du personnel.');
  return ((data as any[]) || []).map(mapStaffAttendance);
}

export async function upsertStaffAttendance(input: {
  attendanceDate: string;
  courseId?: string | null;
  profileId?: string | null;
  trainerId?: string | null;
  status?: 'present' | 'absent' | 'late' | 'excused';
  arrivalTime?: string;
  departureTime?: string;
  observations?: string;
}) {
  const data = await runQuery(
    supabase
      .from('staff_attendance')
      .upsert(
        {
          attendance_date: input.attendanceDate,
          course_id: input.courseId || null,
          profile_id: input.profileId || null,
          trainer_id: input.trainerId || null,
          status: input.status || 'present',
          arrival_time: input.arrivalTime || null,
          departure_time: input.departureTime || null,
          observations: input.observations || null,
        },
        { onConflict: 'attendance_date,profile_id,trainer_id' }
      )
      .select('*, profiles!staff_attendance_profile_id_fkey(full_name), trainers(full_name)')
      .single(),
    'Impossible d enregistrer le pointage du personnel.'
  );
  return mapStaffAttendance(data);
}

export async function fetchScheduledCourses(sessionId?: string, date?: string) {
  let query = supabase
    .from('scheduled_courses')
    .select('*, sessions(name, trainings(title)), profiles(full_name)')
    .order('course_date', { ascending: true });
  if (sessionId) {
    query = query.eq('session_id', sessionId);
  }
  if (date) {
    query = query.eq('course_date', date);
  }
  const data = await runQuery(query, 'Impossible de charger le calendrier.');
  return ((data as any[]) || []).map(mapScheduledCourse);
}

export async function upsertScheduledCourse(course: Partial<ScheduledCourseRecord>) {
  const data = await runQuery(
    supabase
      .from('scheduled_courses')
      .upsert({
        id: course.id || undefined,
        session_id: course.sessionId,
        course_date: course.courseDate,
        start_time: course.startTime,
        end_time: course.endTime,
        trainer_id: course.trainerId,
        status: course.status,
        actual_start_time: course.actualStartTime,
        actual_end_time: course.actualEndTime,
        notes: course.notes,
      })
      .select('*, sessions(name, trainings(title)), profiles(full_name)')
      .single(),
    'Impossible d’enregistrer le cours.'
  );
  return mapScheduledCourse(data);
}

export async function fetchSessionProgram(sessionId: string) {
  // 1. Get session to get trainingId
  const session = (await runQuery(
    supabase.from('sessions').select('training_id').eq('id', sessionId).single(),
    'Session introuvable.'
  )) as any;
  const trainingId = session.training_id;

  // 2. Get linked softwares
  const links = await runQuery(
    supabase.from('training_softwares').select('software_id').eq('training_id', trainingId),
    'Erreur chargement logiciels.'
  );
  const softwareIds = ((links as any[]) || []).map((l) => l.software_id);

  if (softwareIds.length === 0) return [];

  // 3. Get softwares and their steps
  const softwares = await runQuery(
    supabase
      .from('pedagogical_softwares')
      .select('*, pedagogical_software_steps(*)')
      .in('id', softwareIds)
      .order('name'),
    'Erreur chargement etapes.'
  );

  // Flatten steps
  const allSteps: string[] = [];
  ((softwares as any[]) || []).forEach((sw) => {
    const sortedSteps = (sw.pedagogical_software_steps || []).sort((a: any, b: any) => a.step_order - b.step_order);
    sortedSteps.forEach((step: any) => {
      allSteps.push(`${sw.name}: ${step.title}`);
    });
  });

  return allSteps;
}

export async function generateSessionSchedule(sessionId: string) {
  const session = (await runQuery(
    supabase.from('sessions').select('*, trainings(*)').eq('id', sessionId).single(),
    'Impossible de charger la session.'
  )) as any;

  const training = session.trainings;

  // Fallbacks to training data if session data is missing
  const startDate = session.start_date;
  let endDate = session.end_date;
  let daysOfWeek = session.days_of_week && session.days_of_week.length > 0 ? session.days_of_week : (training?.days_of_week || []);
  
  let startTime = session.start_time || '08:00';
  let endTime = session.end_time || '12:00';

  // Extract times from preferredSchedule if available and matches standard patterns
  if (session.preferred_schedule) {
    const timeMatch = session.preferred_schedule.match(/\((\d{2}H\d{2})\s*-\s*(\d{2}H\d{2})\)/i);
    if (timeMatch) {
      startTime = timeMatch[1].replace('H', ':');
      endTime = timeMatch[2].replace('H', ':');
    }
  }

  // Calculate endDate if missing using training duration
  if (!endDate && startDate && training?.duration_value) {
    const start = new Date(startDate);
    const val = training.duration_value;
    const unit = training.duration_unit || 'months';
    const end = new Date(start);

    if (unit === 'days') end.setDate(end.getDate() + val);
    else if (unit === 'weeks') end.setDate(end.getDate() + val * 7);
    else if (unit === 'months') end.setMonth(end.getMonth() + val);

    endDate = end.toISOString().split('T')[0];
  }

  if (!startDate || !endDate || !daysOfWeek || daysOfWeek.length === 0) {
    throw new Error('Parametres de planification incomplets pour cette session (Date debut, Date fin ou Jours de cours manquants).');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const daysOfWeekLower = daysOfWeek.map((d: string) => d.toLowerCase());

  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  const targetDays = daysOfWeekLower.map((d: string) => dayMap[d]).filter((d: any) => d !== undefined);

  const courses = [];
  const current = new Date(start);
  while (current <= end) {
    if (targetDays.includes(current.getDay())) {
      courses.push({
        session_id: sessionId,
        course_date: current.toISOString().split('T')[0],
        start_time: startTime,
        end_time: endTime,
        status: 'scheduled',
      });
    }
    current.setDate(current.getDate() + 1);
  }

  if (courses.length === 0) {
    throw new Error('Aucun jour de cours trouve entre les dates de debut et de fin.');
  }

  const existingCourses = await runQuery<any[]>(
    supabase.from('scheduled_courses').select('id, session_id, course_date').eq('session_id', sessionId),
    'Impossible de verifier les cours deja planifies.'
  );

  const existingByDate = new Map<string, any>();
  for (const record of existingCourses || []) {
    if (record.course_date) {
      existingByDate.set(String(record.course_date), record);
    }
  }

  for (const course of courses) {
    const existing = existingByDate.get(course.course_date);
    if (existing?.id) {
      await runQuery(
        supabase
          .from('scheduled_courses')
          .update({
            start_time: course.start_time,
            end_time: course.end_time,
            status: course.status,
          })
          .eq('id', existing.id),
        'Impossible de mettre a jour un cours du calendrier.'
      );
    } else {
      await runQuery(
        supabase.from('scheduled_courses').insert(course),
        'Impossible de creer un cours du calendrier.'
      );
    }
  }

  return true;
}

export async function fetchInternships() {
  const data = await runQuery(supabase.from('internships').select('*').order('created_at', { ascending: false }), 'Impossible de charger les stages.');
  return ((data as any[]) || []).map(mapInternship);
}

export async function saveInternship(input: {
  id?: string;
  studentId: string;
  sessionId?: string;
  companyName?: string;
  supervisorName?: string;
  supervisorPhone?: string;
  startDate?: string;
  endDate?: string;
  status?: InternshipRecord['status'];
  note?: string;
}) {
  const payload = {
    student_id: input.studentId,
    session_id: input.sessionId || null,
    company_name: input.companyName || null,
    supervisor_name: input.supervisorName || null,
    supervisor_phone: input.supervisorPhone || null,
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    status: input.status || 'planned',
    note: input.note || null,
  };

  const query = input.id
    ? supabase.from('internships').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('internships').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d’enregistrer le stage.');
  return mapInternship(data);
}

export async function fetchDefenses() {
  const data = await runQuery(supabase.from('defenses').select('*').order('scheduled_date', { ascending: true }), 'Impossible de charger les soutenances.');
  return ((data as any[]) || []).map(mapDefense);
}

export async function saveDefense(input: {
  id?: string;
  studentId: string;
  sessionId?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  juryMembers?: string[];
  ranking?: number | null;
  result?: DefenseRecord['result'];
  notes?: string;
}) {
  const payload = {
    student_id: input.studentId,
    session_id: input.sessionId || null,
    scheduled_date: input.scheduledDate || null,
    scheduled_time: input.scheduledTime || null,
    jury_members: input.juryMembers || [],
    ranking: input.ranking ?? null,
    result: input.result || 'pending',
    notes: input.notes || null,
  };

  const query = input.id
    ? supabase.from('defenses').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('defenses').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d’enregistrer la soutenance.');
  return mapDefense(data);
}

export async function fetchCertificates() {
  const data = await runQuery(supabase.from('certificates').select('*').order('created_at', { ascending: false }), 'Impossible de charger les attestations.');
  return ((data as any[]) || []).map(mapCertificate);
}

export async function saveCertificate(input: {
  id?: string;
  studentId: string;
  sessionId?: string;
  issueDate?: string;
  status?: CertificateRecord['status'];
  pdfUrl?: string;
}) {
  const payload = {
    student_id: input.studentId,
    session_id: input.sessionId || null,
    issue_date: input.issueDate || null,
    status: input.status || 'draft',
    pdf_url: input.pdfUrl || null,
  };

  const query = input.id
    ? supabase.from('certificates').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('certificates').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d’enregistrer l’attestation.');
  return mapCertificate(data);
}

// Shop Courses Services
export async function fetchShopCourses() {
  const data = await runQuery(
    supabase.from('shop_courses').select('*').order('created_at', { ascending: false }),
    'Impossible de charger les cours de la boutique.'
  );
  return ((data as any[]) || []).map(mapShopCourse);
}

export async function fetchVisibleShopCourses() {
  const data = await runQuery(
    supabase
      .from('shop_courses')
      .select('*')
      .eq('is_active', true)
      .eq('is_visible_in_shop', true)
      .order('created_at', { ascending: false }),
    'Impossible de charger les cours de la boutique.'
  );
  return ((data as any[]) || []).map(mapShopCourse);
}

export async function saveShopCourse(input: Partial<ShopCourse> & { title: string; priceFcfa: number }) {
  const payload = {
    title: input.title,
    slug: input.slug || null,
    short_description: input.shortDescription || null,
    full_description: input.fullDescription || null,
    price_fcfa: input.priceFcfa,
    is_active: input.isActive ?? true,
    is_visible_in_shop: input.isVisibleInShop ?? true,
    thumbnail_url: input.thumbnailUrl || null,
    category: input.category || null,
    duration_label: input.durationLabel || null,
    level_label: input.levelLabel || null,
  };

  const query = input.id
    ? supabase.from('shop_courses').update(payload).eq('id', input.id).select('*').single()
    : supabase.from('shop_courses').insert(payload).select('*').single();

  const data = await runQuery(query, 'Impossible d’enregistrer le cours.');
  return mapShopCourse(data);
}

export async function toggleShopCourseVisibility(id: string, isVisible: boolean) {
  await runQuery(
    supabase.from('shop_courses').update({ is_visible_in_shop: isVisible }).eq('id', id),
    'Impossible de modifier la visibilite du cours.'
  );
}

export async function toggleShopCourseStatus(id: string, isActive: boolean) {
  await runQuery(
    supabase.from('shop_courses').update({ is_active: isActive }).eq('id', id),
    'Impossible de modifier le statut du cours.'
  );
}

// Cash Management Services
export async function fetchCashTransactions() {
  const data = await runQuery(
    supabase.from('cash_transactions').select('*').order('created_at', { ascending: false }),
    'Impossible de charger les transactions de caisse.'
  );
  return ((data as any[]) || []).map(mapCashTransaction);
}

export async function createCashTransaction(input: {
  type: 'in' | 'out';
  amount: number;
  label: string;
  category: string;
  paymentMethod: string;
  reference?: string;
  personName?: string;
  note?: string;
}) {
  const userId = await getAuthUserId();
  const data = await runQuery(
    supabase
      .from('cash_transactions')
      .insert({
        type: input.type,
        amount: input.amount,
        label: input.label,
        category: input.category,
        payment_method: input.paymentMethod,
        reference: input.reference || null,
        person_name: input.personName || null,
        note: input.note || null,
        created_by: userId,
        status: 'pending',
      })
      .select('*')
      .single(),
    'Impossible de creer la transaction de caisse.'
  );
  return mapCashTransaction(data);
}

export async function approveCashTransaction(id: string) {
  const data = await runQuery(
    supabase
      .from('cash_transactions')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single(),
    'Impossible de valider la transaction.'
  );
  emitAstaDataSync('cash_transaction_approved');
  return mapCashTransaction(data);
}

export async function rejectCashTransaction(id: string) {
  const data = await runQuery(
    supabase
      .from('cash_transactions')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single(),
    'Impossible de rejeter la transaction.'
  );
  emitAstaDataSync('cash_transaction_rejected');
  return mapCashTransaction(data);
}

export async function fetchCashBalance() {
  const data = await runQuery(
    supabase.from('cash_balance').select('*').maybeSingle(),
    'Impossible de charger le solde de caisse.'
  );
  if (!data) return { id: '', centerId: null, balance: 0, updatedAt: new Date().toISOString() };
  return mapCashBalance(data);
}
