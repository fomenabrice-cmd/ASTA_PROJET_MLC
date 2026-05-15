import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { messagingService } from '../services/messagingService';
import { Message } from '../types/messaging';
import { toast } from 'sonner';

export const usePrivateMessages = (
  centerId: string | undefined,
  userId: string | undefined,
  otherUserId: string | undefined
) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!centerId || !userId || !otherUserId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const fetchMessages = async () => {
      setLoading(true);
      try {
        const data = await messagingService.getPrivateMessages(centerId, userId, otherUserId);
        setMessages(data);
        await messagingService.markPrivateThreadAsSeen(userId, otherUserId);
      } catch (error) {
        console.error('Error fetching private messages:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    const channel = supabase
      .channel(`private-chat-${userId}-${otherUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `chat_type=eq.private`,
        },
        (payload) => {
          const next = payload.new as Message;
          const isMatchingThread =
            next &&
            ((next.sender_id === userId && next.receiver_id === otherUserId) ||
              (next.sender_id === otherUserId && next.receiver_id === userId));

          if (!isMatchingThread) return;

          if (payload.eventType === 'INSERT') {
            setMessages((prev) => {
              if (prev.find((message) => message.id === next.id)) return prev;
              return [...prev, next];
            });

            if (next.sender_id === otherUserId) {
              void messagingService.markPrivateThreadAsSeen(userId, otherUserId);
            }
          }

          if (payload.eventType === 'UPDATE') {
            setMessages((prev) => prev.map((message) => (message.id === next.id ? next : message)));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [centerId, userId, otherUserId]);

  const sendPrivateMessage = async (content: string) => {
    if (!centerId || !userId || !otherUserId || !content.trim()) return;

    try {
      await messagingService.sendPrivateMessage(centerId, userId, otherUserId, content);
    } catch (error: any) {
      console.error('Error sending private message:', error);
      toast.error("Erreur d'envoi", {
        description: error.message,
      });
      throw error;
    }
  };

  return { messages, loading, sendPrivateMessage };
};
