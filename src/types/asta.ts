export interface StudentObjective {
  id: string;
  title: string;
  completed: boolean;
}

export interface Grade {
  id: string;
  subject: string;
  score: number;
  date: string;
}

export interface UserPayment {
  id: string;
  amount: number;
  date: string;
  method: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'secretary' | 'personnel' | 'intern' | 'student';
  entityType?: 'profile' | 'student' | 'trainer';
  profileId?: string;
  studentId?: string;
  trainerId?: string;
  status: 'active' | 'inactive';
  paymentStatus?: 'paid' | 'partial' | 'unpaid';
  joinDate: string;
  formation?: string;
  studentCode?: string;
  sessionName?: string;
  sessionStartDate?: string;
  sessionEndDate?: string;
  preferredSchedule?: string;
  avatarUrl?: string;
  progress?: number;
  objectives?: StudentObjective[];
  grades?: Grade[];
  tuitionDue?: number;
  tuitionPaid?: number;
  payments?: UserPayment[];
  hasAccount?: boolean;
  accountEmail?: string;
  generatedPassword?: string;
  credentialsGeneratedAt?: string;
  lastSeenAt?: string;
}

export type AppRole = 'admin' | 'secretary' | 'personnel' | 'student' | 'intern';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  customRoleKey?: string | null;
  customRoleLabel?: string | null;
  centerId?: string;
  avatar?: string;
}

export type NotificationEventType =
  | 'preinscription_submitted'
  | 'preinscription_accepted'
  | 'preinscription_rejected'
  | 'payment_recorded'
  | 'invoice_generated'
  | 'student_created'
  | 'soutenance_scheduled'
  | 'cash_transaction_approved'
  | 'cash_transaction_rejected';

export interface NotificationRecord {
  id: string;
  centerId: string | null;
  userId: string | null;
  type: NotificationEventType;
  title: string;
  message: string;
  channel: 'in_app' | 'email' | 'whatsapp';
  isRead: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardMetrics {
  totalStudents: number;
  pendingPreRegistrations: number;
  activeTrainings: number;
  openSessions: number;
  totalPayments: number;
  globalBalanceDue: number;
  scheduledDefenses: number;
  issuedCertificates: number;
  totalStaff: number;
  newPreRegistrationsThisWeek: number;
}

export interface DashboardMonthlyRevenuePoint {
  monthKey: string;
  monthStart: string;
  income: number;
}

export interface DashboardTopTraining {
  trainingId: string;
  trainingTitle: string;
  studentsCount: number;
}

export interface FinanceOverview {
  totalInvoiced: number;
  totalCollected: number;
  totalBalanceDue: number;
  paidCount: number;
  pendingCount: number;
}

export interface FinanceMonthlyRevenuePoint {
  monthKey: string;
  monthStart: string;
  income: number;
  expenses: number;
  net: number;
}

export interface FinanceTransaction {
  paymentId: string;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  notes: string;
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  trainingTitle: string;
  sessionName: string;
}

export interface InvoiceItemRecord {
  id: string;
  centerId: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceRecord {
  id: string;
  centerId: string;
  studentId: string | null;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  status: 'unpaid' | 'partial' | 'paid' | 'cancelled';
  isLocked: boolean;
  createdAt: string;
  items: InvoiceItemRecord[];
}

export interface RatingFeedbackRecord {
  id: string;
  fromEntityType: 'admin' | 'secretary' | 'trainer' | 'student' | 'personnel';
  fromEntityId: string;
  toEntityType: 'trainer' | 'student';
  toEntityId: string;
  ratingType: 'to_student' | 'to_trainer';
  criteria: Record<string, number>;
  comment: string;
  postedAt: string;
  createdBy: string | null;
}

export interface TrainingRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  durationValue: number;
  durationUnit: 'days' | 'weeks' | 'months';
  scheduleText: string;
  daysOfWeek: string[];
  registrationFee: number;
  tuitionFee: number;
  totalFee: number;
  isActive: boolean;
  language?: 'fr' | 'en';
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  trainingId: string;
  trainingTitle?: string;
  trainingSlug?: string;
  name: string;
  startDate: string;
  endDate: string;
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  maxStudents: number;
  location: string;
  preferredSchedule?: string;
  status: 'draft' | 'open' | 'ongoing' | 'completed' | 'cancelled';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreRegistrationRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  address: string;
  city: string;
  neighborhood: string;
  educationLevel: string;
  profession: string;
  selectedTrainingId: string;
  selectedSessionId: string;
  selectedTrainingTitle?: string;
  selectedSessionName?: string;
  motivation: string;
  softwareUsed: string[];
  preferredSchedule?: string;
  status: 'pending' | 'accepted' | 'rejected';
  submittedAt: string;
  reviewedAt: string;
  reviewedBy: string;
  reviewNote: string;
  linkedStudentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  enrollmentId: string;
  studentId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: 'cash' | 'mobile_money' | 'bank_transfer' | 'card' | 'other';
  reference: string;
  notes: string;
}

export interface EnrollmentRecord {
  id: string;
  studentId: string;
  studentProfileId?: string;
  studentCode?: string;
  studentName?: string;
  studentEmail?: string;
  studentPhone?: string;
  trainingId: string;
  sessionId: string;
  enrollmentDate: string;
  status: 'enrolled' | 'in_progress' | 'completed' | 'cancelled';
  registrationFee: number;
  tuitionFee: number;
  discountAmount: number;
  finalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  trainingTitle?: string;
  trainingDurationValue?: number;
  trainingDurationUnit?: 'days' | 'weeks' | 'months';
  sessionName?: string;
  payments?: PaymentRecord[];
}

export interface StudentRecord {
  id: string;
  profileId?: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  address: string;
  city?: string;
  neighborhood?: string;
  niu?: string;
  educationLevel: string;
  latestDiploma?: string;
  profession: string;
  bio?: string;
  status: 'active' | 'completed' | 'suspended' | 'dropped';
  sourcePreRegistrationId: string;
  createdAt: string;
  updatedAt: string;
  enrollments?: EnrollmentRecord[];
}

export interface AttendanceRecord {
  id: string;
  enrollmentId: string;
  sessionId: string;
  courseId?: string | null;
  attendanceDate: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  note: string;
}

export interface TrainerRecord {
  id: string;
  profileId?: string;
  fullName: string;
  email: string;
  phone: string;
  specialty: string;
  bio: string;
  hourlyRate: number;
  percentRate: number;
  isActive: boolean;
}

export interface ProfileRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin' | 'secretary' | 'trainer' | 'student' | 'superadmin';
  isActive: boolean;
  createdAt: string;
  lastSeenAt?: string;
  avatarPath?: string;
  avatarUrl?: string;
}

export interface StaffAttendanceRecord {
  id: string;
  attendanceDate: string;
  courseId?: string | null;
  profileId: string | null;
  trainerId: string | null;
  fullName: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  arrivalTime: string;
  departureTime: string;
  observations: string;
}

export interface InternshipRecord {
  id: string;
  studentId: string;
  sessionId: string;
  companyName: string;
  supervisorName: string;
  supervisorPhone: string;
  startDate: string;
  endDate: string;
  status: 'planned' | 'ongoing' | 'completed' | 'cancelled';
  note: string;
}

export interface DefenseRecord {
  id: string;
  studentId: string;
  sessionId: string;
  scheduledDate: string;
  scheduledTime: string;
  juryMembers: string[];
  ranking: number | null;
  result: 'pending' | 'passed' | 'failed' | 'excellent' | 'good' | 'average' | null;
  notes: string;
}

export interface CertificateRecord {
  id: string;
  studentId: string;
  sessionId: string;
  certificateNumber: string;
  issueDate: string;
  status: 'draft' | 'issued' | 'revoked';
  pdfUrl: string;
}

export interface CashTransactionRecord {
  id: string;
  centerId: string | null;
  type: 'in' | 'out';
  amount: number;
  label: string;
  category: string;
  paymentMethod: string;
  reference: string;
  personName: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashBalanceRecord {
  id: string;
  centerId: string | null;
  balance: number;
  updatedAt: string;
}

export interface PedagogySoftwareStepRecord {
  id: string;
  softwareId: string;
  stepOrder: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface PedagogySoftwareRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  language?: 'fr' | 'en';
  createdAt: string;
  updatedAt: string;
  steps: PedagogySoftwareStepRecord[];
}

export interface PurchaseCourseRecord {
  id: string;
  centerId: string;
  title: string;
  courseType: 'full' | 'independent';
  priceFcfa: number;
  duration: string;
  description: string;
  software: string;
  rating: number;
  features: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledCourseRecord {
  id: string;
  sessionId: string;
  sessionName?: string;
  trainingTitle?: string;
  courseDate: string;
  startTime: string;
  endTime: string;
  trainerId: string | null;
  trainerName?: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'absent_trainer';
  actualStartTime: string | null;
  actualEndTime: string | null;
  notes: string;
  centerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopCourse {
  id: string;
  centerId?: string;
  title: string;
  slug?: string;
  shortDescription?: string;
  fullDescription?: string;
  priceFcfa: number;
  isActive: boolean;
  isVisibleInShop: boolean;
  thumbnailUrl?: string;
  category?: string;
  durationLabel?: string;
  levelLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrainerCourseLogItem {
  id: string;
  trainerCourseLogId: string;
  packSoftwareId: string;
  chapterId: string;
  chapterTitleSnapshot: string;
  softwareNameSnapshot: string;
}

export interface TrainerCourseLog {
  id: string;
  sessionId: string;
  packId: string;
  trainerId: string;
  courseDate: string;
  generalNote: string;
  status: 'pending_validation' | 'validated' | 'rejected';
  submittedAt: string;
  validatedAt?: string;
  validatedBy?: string;
  rejectionReason?: string;
  items?: TrainerCourseLogItem[];
  // Joined data
  sessionName?: string;
  packTitle?: string;
  trainerName?: string;
  validatorName?: string;
}

export interface StudentProgramProgress {
  id: string;
  studentId: string;
  sessionId: string;
  packId: string;
  chapterId: string;
  status: 'not_started' | 'completed_validated';
  validatedCourseLogId?: string;
  validatedAt?: string;
}

export interface MessageRecord {
  id: string;
  senderId: string;
  content: string;
  chatType: 'global' | 'session' | 'private';
  sessionId?: string;
  receiverId?: string;
  centerId: string;
  createdAt: string;
  profiles?: { fullName: string };
}
