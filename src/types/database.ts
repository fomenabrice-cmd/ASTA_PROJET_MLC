export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          center_id?: string | null;
          full_name: string | null;
          email: string | null;
          phone: string | null;
          role: 'admin' | 'secretary' | 'trainer' | 'student';
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & { id: string; role: 'admin' | 'secretary' | 'trainer' | 'student' };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
      };
      trainings: {
        Row: {
          id: string;
          title: string;
          slug: string | null;
          description: string | null;
          category: string | null;
          duration_value: number | null;
          duration_unit: 'days' | 'weeks' | 'months' | null;
          registration_fee: number;
          tuition_fee: number;
          total_fee: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['trainings']['Row']> & { title: string };
        Update: Partial<Database['public']['Tables']['trainings']['Row']>;
      };
      sessions: {
        Row: {
          id: string;
          training_id: string;
          name: string;
          start_date: string | null;
          end_date: string | null;
          days_of_week: string[];
          start_time: string | null;
          end_time: string | null;
          max_students: number;
          location: string | null;
          status: 'draft' | 'open' | 'ongoing' | 'completed' | 'cancelled';
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['sessions']['Row']> & { training_id: string; name: string };
        Update: Partial<Database['public']['Tables']['sessions']['Row']>;
      };
      pre_registrations: {
        Row: {
          id: string;
          full_name: string;
          email: string | null;
          phone: string;
          gender: string | null;
          date_of_birth: string | null;
          address: string | null;
          education_level: string | null;
          profession: string | null;
          selected_training_id: string | null;
          selected_session_id: string | null;
          motivation: string | null;
          status: 'pending' | 'accepted' | 'rejected';
          submitted_at: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          review_note: string | null;
          linked_student_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['pre_registrations']['Row']> & { full_name: string; phone: string };
        Update: Partial<Database['public']['Tables']['pre_registrations']['Row']>;
      };
      students: {
        Row: {
          id: string;
          student_code: string | null;
          profile_id: string | null;
          full_name: string;
          email: string | null;
          phone: string | null;
          gender: string | null;
          date_of_birth: string | null;
          address: string | null;
          guardian_name: string | null;
          guardian_phone: string | null;
          emergency_contact: string | null;
          education_level: string | null;
          profession: string | null;
          photo_url: string | null;
          status: 'active' | 'completed' | 'suspended' | 'dropped';
          source_pre_registration_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['students']['Row']> & { full_name: string };
        Update: Partial<Database['public']['Tables']['students']['Row']>;
      };
      enrollments: {
        Row: {
          id: string;
          student_id: string;
          training_id: string;
          session_id: string;
          enrollment_date: string;
          status: 'enrolled' | 'in_progress' | 'completed' | 'cancelled';
          registration_fee: number;
          tuition_fee: number;
          discount_amount: number;
          final_amount: number;
          amount_paid: number;
          balance_due: number;
          payment_status: 'unpaid' | 'partial' | 'paid';
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['enrollments']['Row']> & { student_id: string; training_id: string; session_id: string };
        Update: Partial<Database['public']['Tables']['enrollments']['Row']>;
      };
      payments: {
        Row: {
          id: string;
          enrollment_id: string;
          student_id: string;
          amount: number;
          payment_date: string;
          payment_method: 'cash' | 'mobile_money' | 'bank_transfer' | 'card' | 'other';
          reference: string | null;
          notes: string | null;
          recorded_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['payments']['Row']> & { enrollment_id: string; student_id: string; amount: number; payment_method: 'cash' | 'mobile_money' | 'bank_transfer' | 'card' | 'other' };
        Update: Partial<Database['public']['Tables']['payments']['Row']>;
      };
      attendance: {
        Row: {
          id: string;
          enrollment_id: string;
          session_id: string;
          attendance_date: string;
          status: 'present' | 'absent' | 'late' | 'excused';
          note: string | null;
          recorded_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['attendance']['Row']> & { enrollment_id: string; session_id: string; attendance_date: string };
        Update: Partial<Database['public']['Tables']['attendance']['Row']>;
      };
      trainers: {
        Row: {
          id: string;
          profile_id: string | null;
          full_name: string;
          email: string | null;
          phone: string | null;
          specialty: string | null;
          bio: string | null;
          hourly_rate: number | null;
          percent_rate: number | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['trainers']['Row']> & { full_name: string };
        Update: Partial<Database['public']['Tables']['trainers']['Row']>;
      };
      session_trainers: {
        Row: {
          id: string;
          session_id: string;
          trainer_id: string;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['session_trainers']['Row']> & { session_id: string; trainer_id: string };
        Update: Partial<Database['public']['Tables']['session_trainers']['Row']>;
      };
      internships: {
        Row: {
          id: string;
          student_id: string;
          session_id: string | null;
          company_name: string | null;
          supervisor_name: string | null;
          supervisor_phone: string | null;
          start_date: string | null;
          end_date: string | null;
          status: 'planned' | 'ongoing' | 'completed' | 'cancelled';
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['internships']['Row']> & { student_id: string };
        Update: Partial<Database['public']['Tables']['internships']['Row']>;
      };
      defenses: {
        Row: {
          id: string;
          student_id: string;
          session_id: string | null;
          scheduled_date: string | null;
          scheduled_time: string | null;
          jury_members: string[];
          ranking: number | null;
          result: 'pending' | 'passed' | 'failed' | 'excellent' | 'good' | 'average' | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['defenses']['Row']> & { student_id: string };
        Update: Partial<Database['public']['Tables']['defenses']['Row']>;
      };
      certificates: {
        Row: {
          id: string;
          student_id: string;
          session_id: string | null;
          certificate_number: string | null;
          issue_date: string | null;
          status: 'draft' | 'issued' | 'revoked';
          pdf_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['certificates']['Row']> & { student_id: string };
        Update: Partial<Database['public']['Tables']['certificates']['Row']>;
      };
      notifications: {
        Row: {
          id: string;
          center_id: string | null;
          user_id: string | null;
          type: 'preinscription_submitted' | 'preinscription_accepted' | 'preinscription_rejected' | 'payment_recorded' | 'invoice_generated' | 'student_created' | 'soutenance_scheduled';
          title: string;
          message: string;
          channel: 'in_app' | 'email' | 'whatsapp';
          is_read: boolean;
          metadata: Json;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['notifications']['Row']> & { type: Database['public']['Tables']['notifications']['Row']['type']; title: string; message: string };
        Update: Partial<Database['public']['Tables']['notifications']['Row']>;
      };
    };
    Functions: {
      approve_pre_registration: {
        Args: {
          p_pre_registration_id: string;
          p_review_note?: string | null;
          p_create_student?: boolean;
          p_create_enrollment?: boolean;
        };
        Returns: { student_id: string | null; enrollment_id: string | null }[];
      };
      reject_pre_registration: {
        Args: { p_pre_registration_id: string; p_review_note?: string | null };
        Returns: Database['public']['Tables']['pre_registrations']['Row'][];
      };
      record_payment: {
        Args: {
          p_enrollment_id: string;
          p_amount: number;
          p_payment_method: 'cash' | 'mobile_money' | 'bank_transfer' | 'card' | 'other';
          p_reference?: string | null;
          p_notes?: string | null;
        };
        Returns: Database['public']['Tables']['payments']['Row'][];
      };
      get_dashboard_metrics: {
        Args: Record<string, never>;
        Returns: Json;
      };
    };
  };
}
