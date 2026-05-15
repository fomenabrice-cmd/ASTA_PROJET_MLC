import { formatSupabaseError, supabase } from '@/src/lib/supabase';
import type { AppRole } from '@/src/types/asta';

export type NotificationEventType =
  | 'preinscription_submitted'
  | 'preinscription_accepted'
  | 'preinscription_rejected'
  | 'payment_recorded'
  | 'invoice_generated'
  | 'student_created'
  | 'soutenance_scheduled';

export type NotificationChannel = 'in_app' | 'email' | 'whatsapp';

export interface NotificationEntity {
  id: string;
  centerId: string | null;
  userId: string | null;
  type: NotificationEventType;
  title: string;
  message: string;
  channel: NotificationChannel;
  isRead: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface NotificationRow {
  id: string;
  center_id: string | null;
  user_id: string | null;
  type: NotificationEventType;
  title: string;
  message: string;
  channel: NotificationChannel;
  is_read: boolean;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

function mapRow(row: NotificationRow): NotificationEntity {
  return {
    id: row.id,
    centerId: row.center_id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    channel: row.channel || 'in_app',
    isRead: Boolean(row.is_read),
    metadata: row.metadata || {},
    createdAt: row.created_at,
  };
}

export async function getCurrentNotificationContext() {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, centerId: null, role: null as AppRole | null };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('center_id, role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(formatSupabaseError(profileError, 'Impossible de charger le profil notification.'));
  }

  const mappedRole: AppRole | null =
    profile?.role === 'trainer'
      ? 'personnel'
      : (profile?.role as AppRole | null) || null;

  return {
    userId: user.id,
    centerId: profile?.center_id || null,
    role: mappedRole,
  };
}

export async function getNotifications(params: { centerId: string; userId?: string | null; limit?: number }) {
  let query = supabase
    .from('notifications')
    .select('*')
    .eq('center_id', params.centerId)
    .order('created_at', { ascending: false })
    .limit(params.limit || 100);

  if (params.userId) {
    query = query.or(`user_id.is.null,user_id.eq.${params.userId}`);
  } else {
    query = query.is('user_id', null);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de charger les notifications.'));
  }

  return ((data || []) as NotificationRow[]).map(mapRow);
}

export async function createNotification(input: {
  type: NotificationEventType;
  title: string;
  message: string;
  channel?: NotificationChannel;
  userId?: string | null;
  centerId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const context = await getCurrentNotificationContext();
  const centerId = input.centerId || context.centerId;
  if (!centerId) {
    throw new Error('Impossible de determiner le centre pour la notification.');
  }

  const payload = {
    center_id: centerId,
    user_id: input.userId ?? null,
    type: input.type,
    title: input.title,
    message: input.message,
    channel: input.channel || 'in_app',
    metadata: input.metadata || {},
  };

  const { data, error } = await supabase.from('notifications').insert(payload).select('*').single();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de creer la notification.'));
  }

  return mapRow(data as NotificationRow);
}

export async function markAsRead(id: string) {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de marquer la notification comme lue.'));
  }
}

export async function markAllAsRead(params: { centerId: string; userId?: string | null }) {
  let query = supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('center_id', params.centerId)
    .eq('is_read', false);

  if (params.userId) {
    query = query.or(`user_id.is.null,user_id.eq.${params.userId}`);
  } else {
    query = query.is('user_id', null);
  }

  const { error } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Impossible de marquer toutes les notifications comme lues.'));
  }
}

export function subscribeToNotifications(
  centerId: string,
  callback: (notification: NotificationEntity, eventType: 'INSERT' | 'UPDATE') => void
) {
  const channel = supabase
    .channel(`notifications:${centerId}:${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `center_id=eq.${centerId}`,
      },
      (payload) => {
        callback(mapRow(payload.new as NotificationRow), 'INSERT');
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `center_id=eq.${centerId}`,
      },
      (payload) => {
        callback(mapRow(payload.new as NotificationRow), 'UPDATE');
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

