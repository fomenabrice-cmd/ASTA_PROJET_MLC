export type AppUserRole = 'admin' | 'secretary' | 'personnel' | 'student' | 'intern';

export interface Agency {
  id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  description: string;
  availableSlots: number;
  createdAt: string;
}

export interface InternshipEligibility {
  id: number;
  userId: string;
  studentName: string;
  formation: string;
  currentRole: 'student' | 'intern';
  approvedByTrainer: boolean;
  approvedByAdmin: boolean;
  status: 'pending' | 'approved' | 'rejected';
  trainerComment?: string | null;
  adminComment?: string | null;
  recommendedAgencyId?: number | null;
  recommendedAgencyName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InternshipValidationHistory {
  id: number;
  userId: string;
  actionByRole: string;
  actionByName: string;
  actionType: string;
  comment?: string | null;
  createdAt: string;
}
