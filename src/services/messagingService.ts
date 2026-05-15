import { supabase } from '../lib/supabase';
import { Message, SessionChatSummary, ChatParticipant } from '../types/messaging';
import type { AppUser } from '../types/asta';

function mapMessage(row: any): Message {
  return {
    id: row.id,
    center_id: row.center_id,
    sender_id: row.sender_id,
    receiver_id: row.receiver_id || null,
    session_id: row.session_id || null,
    chat_type: row.chat_type,
    content: row.content,
    created_at: row.created_at,
    is_seen: Boolean(row.is_seen),
    seen_at: row.seen_at || null,
    sender: row.sender
      ? {
          id: row.sender.id,
          full_name: row.sender.full_name,
          role: row.sender.role || null,
          last_seen_at: row.sender.last_seen_at || null,
        }
      : undefined,
  };
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export const messagingService = {
  async getGlobalMessages(centerId: string, limit = 100) {
    const { data, error } = await supabase
      .from('messages')
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .eq('center_id', centerId)
      .eq('chat_type', 'global')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return ((data || []) as any[]).reverse().map(mapMessage);
  },

  async sendGlobalMessage(centerId: string, senderId: string, content: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert([
        {
          center_id: centerId,
          sender_id: senderId,
          content,
          chat_type: 'global',
        },
      ])
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .single();

    if (error) throw error;
    return mapMessage(data);
  },

  async getAvailableProfiles(centerId: string, currentUserId: string): Promise<ChatParticipant[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, last_seen_at, is_active')
      .eq('center_id', centerId)
      .eq('is_active', true)
      .neq('id', currentUserId)
      .order('full_name');

    if (error) throw error;

    const directProfiles = ((data || []) as any[]).map((row) => ({
      id: row.id,
      fullName: row.full_name || row.email || 'Utilisateur',
      email: row.email || null,
      role: row.role || 'student',
      lastSeenAt: row.last_seen_at || null,
    }));

    const { data: centerStudents, error: centerStudentsError } = await supabase
      .from('students')
      .select('profile_id')
      .eq('center_id', centerId)
      .not('profile_id', 'is', null);

    if (centerStudentsError) throw centerStudentsError;

    const { data: enrollmentStudents, error: enrollmentStudentsError } = await supabase
      .from('enrollments')
      .select('students!inner(profile_id), sessions!inner(center_id)')
      .eq('sessions.center_id', centerId);

    if (enrollmentStudentsError) throw enrollmentStudentsError;

    const candidateProfileIds = new Set<string>();

    ((centerStudents || []) as any[]).forEach((row) => {
      if (row?.profile_id && row.profile_id !== currentUserId) {
        candidateProfileIds.add(row.profile_id);
      }
    });

    ((enrollmentStudents || []) as any[]).forEach((row) => {
      const profileId = row?.students?.profile_id;
      if (profileId && profileId !== currentUserId) {
        candidateProfileIds.add(profileId);
      }
    });

    const directProfileIds = new Set(directProfiles.map((profile) => profile.id));
    const missingProfileIds = Array.from(candidateProfileIds).filter((id) => !directProfileIds.has(id));

    let studentLinkedProfiles: ChatParticipant[] = [];
    if (missingProfileIds.length > 0) {
      const { data: missingProfiles, error: missingProfilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, last_seen_at, is_active')
        .in('id', missingProfileIds)
        .eq('is_active', true)
        .order('full_name');

      if (missingProfilesError) throw missingProfilesError;

      studentLinkedProfiles = ((missingProfiles || []) as any[]).map((row) => ({
        id: row.id,
        fullName: row.full_name || row.email || 'Utilisateur',
        email: row.email || null,
        role: row.role || 'student',
        lastSeenAt: row.last_seen_at || null,
      }));
    }

    return uniqueById([...directProfiles, ...studentLinkedProfiles]).sort((left, right) =>
      left.fullName.localeCompare(right.fullName, 'fr', { sensitivity: 'base' })
    );
  },

  async getPrivateMessages(centerId: string, currentUserId: string, otherUserId: string, limit = 100) {
    const { data, error } = await supabase
      .from('messages')
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .eq('center_id', centerId)
      .eq('chat_type', 'private')
      .or(
        `and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return ((data || []) as any[]).reverse().map(mapMessage);
  },

  async sendPrivateMessage(centerId: string, senderId: string, receiverId: string, content: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert([
        {
          center_id: centerId,
          sender_id: senderId,
          receiver_id: receiverId,
          content,
          chat_type: 'private',
        },
      ])
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .single();

    if (error) throw error;
    return mapMessage(data);
  },

  async markPrivateThreadAsSeen(currentUserId: string, otherUserId: string) {
    const { error } = await supabase
      .from('messages')
      .update({
        is_seen: true,
        seen_at: new Date().toISOString(),
      })
      .eq('chat_type', 'private')
      .eq('receiver_id', currentUserId)
      .eq('sender_id', otherUserId)
      .eq('is_seen', false);

    if (error) throw error;
  },

  async getAccessibleSessions(centerId: string, user: AppUser): Promise<SessionChatSummary[]> {
    if (user.role === 'student' && !user.customRoleKey) {
      const { data: studentRecord, error: studentError } = await supabase
        .from('students')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle();

      if (studentError) throw studentError;
      if (!studentRecord?.id) return [];

      const { data, error } = await supabase
        .from('enrollments')
        .select(
          `
          session_id,
          sessions!inner(
            id,
            name,
            start_date,
            end_date,
            trainings(title)
          )
        `
        )
        .eq('student_id', studentRecord.id);

      if (error) throw error;

      return uniqueById(
        ((data || []) as any[])
          .map((row) => row.sessions)
          .filter(Boolean)
          .map((session: any) => ({
            id: session.id,
            name: session.name,
            trainingTitle: session.trainings?.title || null,
            startDate: session.start_date || null,
            endDate: session.end_date || null,
          }))
      );
    }

    const { data, error } = await supabase
      .from('sessions')
      .select('id, name, start_date, end_date, trainings(title)')
      .eq('center_id', centerId)
      .order('start_date', { ascending: false });

    if (error) throw error;

    return ((data || []) as any[]).map((session) => ({
      id: session.id,
      name: session.name,
      trainingTitle: session.trainings?.title || null,
      startDate: session.start_date || null,
      endDate: session.end_date || null,
    }));
  },

  async getSessionParticipants(centerId: string, sessionId: string): Promise<ChatParticipant[]> {
    const { data: staffData, error: staffError } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, last_seen_at, is_active')
      .eq('center_id', centerId)
      .eq('is_active', true)
      .in('role', ['admin', 'secretary', 'trainer', 'superadmin']);

    if (staffError) throw staffError;

    const { data: enrollmentData, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('student_id')
      .eq('session_id', sessionId);

    if (enrollmentError) throw enrollmentError;

    const studentIds = ((enrollmentData || []) as any[])
      .map((row) => row.student_id)
      .filter(Boolean);

    let studentProfiles: ChatParticipant[] = [];
    if (studentIds.length > 0) {
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('profile_id')
        .in('id', studentIds)
        .not('profile_id', 'is', null);

      if (studentError) throw studentError;

      const profileIds = ((studentData || []) as any[])
        .map((row) => row.profile_id)
        .filter(Boolean);

      if (profileIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, full_name, email, role, last_seen_at, is_active')
          .in('id', profileIds)
          .eq('is_active', true);

        if (profileError) throw profileError;

        studentProfiles = ((profileData || []) as any[]).map((row) => ({
          id: row.id,
          fullName: row.full_name || row.email || 'Eleve',
          email: row.email || null,
          role: row.role || 'student',
          lastSeenAt: row.last_seen_at || null,
        }));
      }
    }

    const staffProfiles = ((staffData || []) as any[]).map((row) => ({
      id: row.id,
      fullName: row.full_name || row.email || 'Personnel',
      email: row.email || null,
      role: row.role || 'trainer',
      lastSeenAt: row.last_seen_at || null,
    }));

    return uniqueById([...staffProfiles, ...studentProfiles]);
  },

  async getSessionMessages(centerId: string, sessionId: string, limit = 100) {
    const { data, error } = await supabase
      .from('messages')
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .eq('center_id', centerId)
      .eq('chat_type', 'session')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return ((data || []) as any[]).reverse().map(mapMessage);
  },

  async sendSessionMessage(centerId: string, senderId: string, sessionId: string, content: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert([
        {
          center_id: centerId,
          sender_id: senderId,
          session_id: sessionId,
          content,
          chat_type: 'session',
        },
      ])
      .select(
        `
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `
      )
      .single();

    if (error) throw error;
    return mapMessage(data);
  },

  async getRecentMessages(centerId: string, limit = 10) {
    const { data, error } = await supabase
      .from('messages')
      .select(`
        id,
        center_id,
        sender_id,
        receiver_id,
        session_id,
        chat_type,
        content,
        created_at,
        is_seen,
        seen_at,
        sender:profiles!sender_id(id, full_name, role, last_seen_at)
      `)
      .eq('center_id', centerId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return ((data || []) as any[]).map(mapMessage);
  },
};
