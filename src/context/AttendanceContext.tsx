import React, { createContext, useContext, ReactNode, useState } from 'react';

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface StaffAttendance {
  id: string;
  name: string;
  status: AttendanceStatus;
  arrivalTime?: string;
  departureTime?: string;
  observations?: string;
}

export interface AttendanceContextType {
  staffAttendance: StaffAttendance[];
  updateStaffAttendance: (id: string, updates: Partial<StaffAttendance>) => void;
  studentAttendance: Record<string, Record<string, Record<string, boolean>>>;
  markStudentAttendance: (sessionId: string, date: string, studentId: string, isPresent: boolean) => void;
  studentProgress: Record<string, Record<string, string[]>>;
  trainerProgress: Record<string, Record<string, string[]>>;
  validateStep: (trainerId: string, sessionId: string, softwareId: string, stepId: string) => void;
}

const INITIAL_ATTENDANCE_DATA = {
  staffAttendance: [
    { id: 't1', name: 'Jean Formateur', status: 'present', arrivalTime: '08:55', observations: 'Arrivé en avance' },
    { id: 't2', name: 'Sophie Experte', status: 'late', arrivalTime: '09:15', observations: 'Problème de transport' },
  ] as StaffAttendance[],
  studentAttendance: {
    s1: {
      '2026-04-01': {
        st1: true,
        st2: false,
        st3: true,
      },
    },
  } as Record<string, Record<string, Record<string, boolean>>>,
  studentProgress: {
    st1: { revit: ['step1', 'step2'] },
    st2: { revit: ['step1', 'step2'] },
    st3: { revit: ['step1', 'step2'] },
  } as Record<string, Record<string, string[]>>,
  trainerProgress: {
    t1: { revit: ['step1', 'step2'] },
  } as Record<string, Record<string, string[]>>,
};

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export const AttendanceProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [attendanceData, setAttendanceData] = useState(INITIAL_ATTENDANCE_DATA);

  const updateStaffAttendance = (id: string, updates: Partial<StaffAttendance>) => {
    setAttendanceData((prev) => ({
      ...prev,
      staffAttendance: prev.staffAttendance.map((staff) =>
        staff.id === id ? { ...staff, ...updates } : staff
      ),
    }));
  };

  const markStudentAttendance = (sessionId: string, date: string, studentId: string, isPresent: boolean) => {
    setAttendanceData((prev) => ({
      ...prev,
      studentAttendance: {
        ...prev.studentAttendance,
        [sessionId]: {
          ...prev.studentAttendance[sessionId],
          [date]: {
            ...(prev.studentAttendance[sessionId]?.[date] || {}),
            [studentId]: isPresent,
          },
        },
      },
    }));
  };

  const validateStep = (trainerId: string, sessionId: string, softwareId: string, stepId: string) => {
    const today = new Date().toISOString().split('T')[0];

    setAttendanceData((prev) => {
      const trainerSteps = prev.trainerProgress[trainerId]?.[softwareId] || [];
      const nextTrainerSteps = trainerSteps.includes(stepId) ? trainerSteps : [...trainerSteps, stepId];
      const sessionDayAttendance = prev.studentAttendance[sessionId]?.[today] || {};
      const nextStudentProgress = { ...prev.studentProgress };

      Object.entries(sessionDayAttendance).forEach(([studentId, isPresent]) => {
        if (!isPresent) {
          return;
        }

        const currentStudentSteps = nextStudentProgress[studentId]?.[softwareId] || [];
        if (currentStudentSteps.includes(stepId)) {
          return;
        }

        nextStudentProgress[studentId] = {
          ...nextStudentProgress[studentId],
          [softwareId]: [...currentStudentSteps, stepId],
        };
      });

      return {
        ...prev,
        trainerProgress: {
          ...prev.trainerProgress,
          [trainerId]: {
            ...prev.trainerProgress[trainerId],
            [softwareId]: nextTrainerSteps,
          },
        },
        studentProgress: nextStudentProgress,
      };
    });
  };

  return (
    <AttendanceContext.Provider
      value={{
        staffAttendance: attendanceData.staffAttendance,
        updateStaffAttendance,
        studentAttendance: attendanceData.studentAttendance,
        markStudentAttendance,
        studentProgress: attendanceData.studentProgress,
        trainerProgress: attendanceData.trainerProgress,
        validateStep,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
};

export const useAttendance = () => {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error('useAttendance must be used within AttendanceProvider');
  }
  return context;
};
