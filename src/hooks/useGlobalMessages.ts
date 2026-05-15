import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { messagingService } from '../services/messagingService';
import { Message } from '../types/messaging';

export const useGlobalMessages = (centerId: string | undefined, userId: string | undefined) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!centerId || !userId) return;

    const fetchMessages = async () => {
      try {
        const data = await messagingService.getGlobalMessages(centerId);
        setMessages(data);
      } catch (error) {
        console.error('Error fetching global messages:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    // REALTIME SUBSCRIPTION
    const channel = supabase
      .channel('global-chat')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `center_id=eq.${centerId}`
        },
        (payload) => {
          const newMessage = payload.new as Message;
          // Filter for global chat type if needed
          if ((newMessage as any).chat_type === 'global') {
            setMessages((prev) => [...prev, newMessage]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [centerId, userId]);

  const sendMessage = async (content: string) => {
    if (!centerId || !userId || !content.trim()) return;
    try {
      await messagingService.sendGlobalMessage(centerId, userId, content);
    } catch (error) {
      console.error('Error sending global message:', error);
    }
  };

  return { messages, loading, sendMessage };
};
