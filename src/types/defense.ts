export type DefenseSessionType = 'defense_only' | 'certificate_only' | 'defense_and_certificate';
export type DefenseSessionStatus = 'draft' | 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type DefenseCandidateType = 'student' | 'trainee';
export type DefenseStatus = 'scheduled' | 'completed' | 'absent' | 'postponed';
export type DefenseResultStatus = 'pending' | 'passed' | 'failed';
export type AttestationStatus = 'pending' | 'ready' | 'delivered';

export interface DefenseSessionListItem {
  id: number;
  name: string;
  sessionType: DefenseSessionType;
  startDate: string;
  endDate: string;
  description: string | null;
  status: DefenseSessionStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  dayCount: number;
  candidateCount: number;
}

export interface DefenseDay {
  id: number;
  sessionId: number;
  defenseDate: string;
  maxCandidates: number;
  notes: string | null;
  createdAt: string;
  candidateCount: number;
  remainingSlots: number;
}

export interface DefenseCandidate {
  id: number;
  sessionId: number;
  defenseDayId: number;
  userId: string;
  candidateName: string;
  formation: string;
  candidateType: DefenseCandidateType;
  rankOrder: number;
  scheduledTime: string | null;
  juryPresidentId: string | null;
  juryMember1Id: string | null;
  juryMember2Id: string | null;
  supervisorId: string | null;
  juryPresidentName: string | null;
  juryMember1Name: string | null;
  juryMember2Name: string | null;
  supervisorName: string | null;
  defenseStatus: DefenseStatus;
  resultStatus: DefenseResultStatus;
  attestationStatus: AttestationStatus;
  attestationDeliveryDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  defenseDate: string;
}

export interface DefenseJurySummary {
  juryId: string;
  juryName: string;
  assignedCount: number;
}

export interface DefenseSessionDetail {
  id: number;
  name: string;
  sessionType: DefenseSessionType;
  startDate: string;
  endDate: string;
  description: string | null;
  status: DefenseSessionStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  days: DefenseDay[];
  candidates: DefenseCandidate[];
  jurySummary: DefenseJurySummary[];
}

export interface DefenseEligibleCandidate {
  userId: string;
  fullName: string;
  formation: string;
  candidateType: DefenseCandidateType;
  eligibilityLabel: string;
  isEligible: boolean;
}

export interface DefenseJuryMember {
  id: string;
  name: string;
  role: string;
  specialty: string;
}
