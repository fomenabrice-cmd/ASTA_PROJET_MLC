export interface MessageSender {
  id: string;
  full_name: string;
  role?: string | null;
  last_seen_at?: string | null;
}

export interface Message {
  id: string;
  center_id: string;
  sender_id: string;
  receiver_id?: string | null;
  session_id?: string | null;
  chat_type: 'global' | 'private' | 'session';
  content: string;
  created_at: string;
  is_seen?: boolean;
  seen_at?: string | null;
  sender?: MessageSender;
}

export interface ChatParticipant {
  id: string;
  fullName: string;
  email?: string | null;
  role: string;
  lastSeenAt?: string | null;
}

export interface SessionChatSummary {
  id: string;
  name: string;
  trainingTitle?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}
