import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { messagingService } from '../services/messagingService';
import { Message } from '../types/messaging';

export const useSessionMessages = (
  centerId: string | undefined,
  userId: string | undefined,
  sessionId: string | undefined
) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!centerId || !userId || !sessionId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const fetchMessages = async () => {
      setLoading(true);
      try {
        const data = await messagingService.getSessionMessages(centerId, sessionId);
        setMessages(data);
      } catch (error) {
        console.error('Error fetching session messages:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    const channel = supabase
      .channel(`session-chat-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const next = payload.new as Message;
          if (next.chat_type !== 'session') return;
          setMessages((prev) => {
            if (prev.find((message) => message.id === next.id)) return prev;
            return [...prev, next];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [centerId, userId, sessionId]);

  const sendSessionMessage = async (content: string) => {
    if (!centerId || !userId || !sessionId || !content.trim()) return;
    await messagingService.sendSessionMessage(centerId, userId, sessionId, content);
  };

  return { messages, loading, sendSessionMessage };
};
