import React, { useState, useRef, useEffect } from 'react';
import { useGlobalMessages } from '../../hooks/useGlobalMessages';
import { MessageBubble } from './MessageBubble';
import { Send, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';

interface ChatGlobalProps {
  centerId: string;
  userId: string;
}

export const ChatGlobal: React.FC<ChatGlobalProps> = ({ centerId, userId }) => {
  const { t } = useTranslation();
  const { messages, loading, sendMessage } = useGlobalMessages(centerId, userId);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      await sendMessage(newMessage);
      setNewMessage('');
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-280px)] bg-slate-50/50 rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
      {/* Header */}
      <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
            G
          </div>
          <div>
            <h3 className="font-bold text-slate-900">{t('messages.tabs.global')}</h3>
            <p className="text-xs text-slate-500">{t('messages.everyone_in_center')}</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-2 min-h-[420px] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-opacity-5">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
            <p className="text-sm italic">{t('messages.no_messages_yet')}</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              content={msg.content}
              senderName={msg.sender_id === userId ? undefined : (msg.sender ? msg.sender.full_name : t('common.roles.personnel'))}
              createdAt={msg.created_at}
              isOwn={msg.sender_id === userId}
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="bg-white p-4 border-t border-slate-200 flex gap-3">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={t('messages.type_message')}
          disabled={isSending}
          className="flex-1 px-4 py-3 bg-slate-100 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm"
        />
        <Button
          type="submit"
          disabled={!newMessage.trim() || isSending}
          className="w-12 h-12 rounded-2xl bg-blue-600 text-white p-0 flex items-center justify-center hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0"
        >
          {isSending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </Button>
      </form>
    </div>
  );
};
