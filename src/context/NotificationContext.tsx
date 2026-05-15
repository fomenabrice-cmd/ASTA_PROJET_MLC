import React, { createContext, useCallback, useContext, ReactNode, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Clock, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserRole } from '@/src/views/Auth/types';
import {
  createNotification,
  getCurrentNotificationContext,
  getNotifications,
  markAllAsRead,
  markAsRead as markNotificationAsRead,
  NotificationChannel,
  NotificationEntity,
  NotificationEventType,
  subscribeToNotifications,
} from '@/src/services/notificationService';
import { formatSupabaseError } from '@/src/lib/supabase';

export type NotificationType = 'success' | 'error' | 'warning' | 'info' | 'clock';
export type NotificationTargetView =
  | 'dashboard'
  | 'users'
  | 'pedagogy'
  | 'finance'
  | 'purchase'
  | 'sessions'
  | 'attendance'
  | 'ratings'
  | 'registration'
  | 'preregistration'
  | 'internships'
  | 'defenses';

export interface Notification {
  id: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: string;
  read: boolean;
  roles?: UserRole[];
  userId?: string | null;
  targetView?: NotificationTargetView;
}

interface NotificationContextType {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read' | 'eventType'> & {
    eventType?: NotificationEventType;
    channel?: NotificationChannel;
    userId?: string | null;
    metadata?: Record<string, unknown>;
  }) => void;
  markAsRead: (id: string) => void;
  clearAll: () => void;
  unreadCount: number;
  activeRole: UserRole | null;
  setActiveRole: (role: UserRole | null) => void;
  setToastActionHandler: (handler: ((notification: Notification) => void) | null) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const VIEW_SET = new Set<NotificationTargetView>([
  'dashboard',
  'users',
  'pedagogy',
  'finance',
  'purchase',
  'sessions',
  'attendance',
  'ratings',
  'registration',
  'preregistration',
  'internships',
  'defenses',
]);

const ROLE_SET = new Set<UserRole>(['admin', 'secretary', 'personnel', 'student', 'intern']);

function parseRoles(value: unknown): UserRole[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const filtered = value.filter((item): item is UserRole => typeof item === 'string' && ROLE_SET.has(item as UserRole));
  return filtered.length > 0 ? filtered : undefined;
}

function parseTargetView(value: unknown): NotificationTargetView | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  return VIEW_SET.has(value as NotificationTargetView) ? (value as NotificationTargetView) : undefined;
}

function eventToType(eventType: NotificationEventType): NotificationType {
  if (eventType === 'preinscription_rejected') return 'error';
  if (eventType === 'payment_recorded') return 'success';
  if (eventType === 'invoice_generated') return 'info';
  if (eventType === 'soutenance_scheduled') return 'clock';
  return 'info';
}

function eventToTarget(eventType: NotificationEventType): NotificationTargetView {
  if (eventType === 'payment_recorded' || eventType === 'invoice_generated') return 'finance';
  if (eventType === 'soutenance_scheduled') return 'defenses';
  return 'preregistration';
}

function inferEventType(target?: NotificationTargetView): NotificationEventType {
  if (target === 'finance') return 'payment_recorded';
  if (target === 'defenses') return 'soutenance_scheduled';
  if (target === 'preregistration') return 'preinscription_submitted';
  return 'invoice_generated';
}

function mapEntityToNotification(entity: NotificationEntity): Notification {
  const metadata = entity.metadata || {};
  const uiType = metadata.uiType;
  const parsedUiType =
    typeof uiType === 'string' && ['success', 'error', 'warning', 'info', 'clock'].includes(uiType)
      ? (uiType as NotificationType)
      : eventToType(entity.type);

  return {
    id: entity.id,
    eventType: entity.type,
    title: entity.title,
    message: entity.message,
    type: parsedUiType,
    timestamp: entity.createdAt,
    read: entity.isRead,
    roles: parseRoles(metadata.roles),
    userId: entity.userId,
    targetView: parseTargetView(metadata.targetView) || eventToTarget(entity.type),
  };
}

function upsertById(notifications: Notification[], next: Notification) {
  const exists = notifications.some((item) => item.id === next.id);
  if (exists) {
    return notifications.map((item) => (item.id === next.id ? next : item));
  }
  return [next, ...notifications];
}

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [allNotifications, setAllNotifications] = useState<Notification[]>([]);
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [toastActionHandler, setToastActionHandler] = useState<((notification: Notification) => void) | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [centerId, setCenterId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const canSeeNotification = useCallback(
    (notification: Notification) => {
      if (!activeRole) {
        return false;
      }
      if (notification.userId && notification.userId !== userId) {
        return false;
      }
      if (!notification.roles || notification.roles.length === 0) {
        return true;
      }
      return notification.roles.includes(activeRole);
    },
    [activeRole, userId]
  );

  const visibleNotifications = useMemo(() => allNotifications.filter(canSeeNotification), [allNotifications, canSeeNotification]);

  useEffect(() => {
    let alive = true;

    const loadNotifications = async () => {
      if (!activeRole) {
        setAllNotifications([]);
        setCenterId(null);
        setUserId(null);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const context = await getCurrentNotificationContext();
        if (!alive) return;

        if (!context.centerId) {
          setCenterId(null);
          setUserId(context.userId);
          setAllNotifications([]);
          setError('Centre utilisateur introuvable pour les notifications.');
          return;
        }

        setCenterId(context.centerId);
        setUserId(context.userId);

        const rows = await getNotifications({
          centerId: context.centerId,
          userId: context.userId,
          limit: 100,
        });
        if (!alive) return;

        setAllNotifications(rows.map(mapEntityToNotification));
      } catch (cause) {
        if (!alive) return;
        setError(formatSupabaseError(cause, 'Impossible de charger les notifications.'));
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    };

    void loadNotifications();
    return () => {
      alive = false;
    };
  }, [activeRole]);

  useEffect(() => {
    if (!activeRole || !centerId) {
      return;
    }

    const unsubscribe = subscribeToNotifications(centerId, (entity) => {
      if (entity.userId && userId && entity.userId !== userId) {
        return;
      }
      const mapped = mapEntityToNotification(entity);
      setAllNotifications((prev) => upsertById(prev, mapped));
    });

    return () => {
      unsubscribe();
    };
  }, [activeRole, centerId, userId]);

  const addNotification = useCallback<NotificationContextType['addNotification']>((notification) => {
    void (async () => {
      try {
        const eventType = notification.eventType || inferEventType(notification.targetView);
        const created = await createNotification({
          type: eventType,
          title: notification.title,
          message: notification.message,
          channel: notification.channel || 'in_app',
          userId: notification.userId ?? null,
          metadata: {
            uiType: notification.type,
            targetView: notification.targetView || eventToTarget(eventType),
            roles: notification.roles || [],
            ...(notification.metadata || {}),
          },
        });
        setAllNotifications((prev) => upsertById(prev, mapEntityToNotification(created)));
      } catch (cause) {
        console.error('[notifications] create failed', cause);
        setError(formatSupabaseError(cause, 'Impossible de creer la notification.'));
      }
    })();
  }, []);

  const markAsRead = useCallback<NotificationContextType['markAsRead']>((id) => {
    setAllNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    void markNotificationAsRead(id).catch((cause) => {
      console.error('[notifications] markAsRead failed', cause);
      setError(formatSupabaseError(cause, 'Impossible de marquer la notification comme lue.'));
    });
  }, []);

  const clearAll = useCallback<NotificationContextType['clearAll']>(() => {
    if (!activeRole || !centerId) {
      return;
    }
    setAllNotifications((prev) => prev.map((item) => (canSeeNotification(item) ? { ...item, read: true } : item)));
    void markAllAsRead({ centerId, userId }).catch((cause) => {
      console.error('[notifications] markAllAsRead failed', cause);
      setError(formatSupabaseError(cause, 'Impossible de marquer toutes les notifications comme lues.'));
    });
  }, [activeRole, canSeeNotification, centerId, userId]);

  const unreadCount = visibleNotifications.filter((notification) => !notification.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications: visibleNotifications,
        loading,
        error,
        addNotification,
        markAsRead,
        clearAll,
        unreadCount,
        activeRole,
        setActiveRole,
        setToastActionHandler,
      }}
    >
      {children}
      {activeRole ? (
        <NotificationToast
          notifications={visibleNotifications.filter((notification) => !notification.read).slice(0, 3)}
          onToastClick={toastActionHandler}
        />
      ) : null}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

const NotificationToast: React.FC<{ notifications: Notification[]; onToastClick: ((notification: Notification) => void) | null }> = ({
  notifications,
  onToastClick,
}) => {
  const { markAsRead } = useNotifications();

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[9999] flex flex-col gap-3">
      <AnimatePresence>
        {notifications.map((notification) => (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            onClick={() => {
              markAsRead(notification.id);
              onToastClick?.(notification);
            }}
            className="group pointer-events-auto relative flex w-80 cursor-pointer gap-4 overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-2xl"
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                notification.type === 'success'
                  ? 'bg-emerald-100 text-emerald-600'
                  : notification.type === 'error'
                    ? 'bg-red-100 text-red-600'
                    : notification.type === 'warning'
                      ? 'bg-amber-100 text-amber-600'
                      : 'bg-blue-100 text-blue-600'
              }`}
            >
              {notification.type === 'success' ? <CheckCircle2 size={20} /> : null}
              {notification.type === 'error' ? <AlertCircle size={20} /> : null}
              {notification.type === 'warning' ? <AlertCircle size={20} /> : null}
              {notification.type === 'clock' ? <Clock size={20} /> : null}
              {notification.type === 'info' ? <Info size={20} /> : null}
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="truncate text-sm font-bold text-slate-900">{notification.title}</h4>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{notification.message}</p>
              <p className="mt-2 text-[10px] font-medium text-slate-400">
                {new Date(notification.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </p>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  markAsRead(notification.id);
                  onToastClick?.(notification);
                }}
                className="mt-3 inline-flex rounded-lg bg-[#1e40af] px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:bg-blue-900"
              >
                OK
              </button>
            </div>

            <button
              onClick={(event) => {
                event.stopPropagation();
                markAsRead(notification.id);
              }}
              className="absolute right-2 top-2 p-1 text-slate-300 opacity-0 transition-all group-hover:opacity-100 hover:text-slate-500"
            >
              <X size={14} />
            </button>

            <div
              className={`absolute bottom-0 left-0 top-0 w-1 ${
                notification.type === 'success'
                  ? 'bg-emerald-500'
                  : notification.type === 'error'
                    ? 'bg-red-500'
                    : notification.type === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-blue-500'
              }`}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
