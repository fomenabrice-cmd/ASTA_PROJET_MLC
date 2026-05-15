import React, { useState, useEffect, useRef } from 'react';
import { usePrivateMessages } from '../../hooks/usePrivateMessages';
import { messagingService } from '../../services/messagingService';
import { ChatParticipant } from '../../types/messaging';
import { MessageBubble } from './MessageBubble';
import { Send, Loader2, User, Search, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { formatPresenceLabel, isUserOnline } from '../../lib/presence';

interface PrivateChatProps {
  centerId: string;
  userId: string;
}

export const PrivateChat: React.FC<PrivateChatProps> = ({ centerId, userId }) => {
  const { t } = useTranslation();
  const [users, setUsers] = useState<ChatParticipant[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatParticipant | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { messages, loading: loadingMessages, sendPrivateMessage } = usePrivateMessages(
    centerId,
    userId,
    selectedUser?.id
  );

  useEffect(() => {
    let active = true;

    const loadUsers = async () => {
      try {
        const data = await messagingService.getAvailableProfiles(centerId, userId);
        if (active) {
          setUsers(data);
          setSelectedUser((current) => data.find((entry) => entry.id === current?.id) || current);
        }
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        if (active) {
          setLoadingUsers(false);
        }
      }
    };

    loadUsers();
    const interval = window.setInterval(loadUsers, 30000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [centerId, userId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser || isSending) return;

    try {
      setIsSending(true);
      await sendPrivateMessage(newMessage);
      setNewMessage('');
    } catch (error: any) {
      toast.error(t('messages.error_sending_message'), {
        description: error.message,
      });
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filteredUsers = users.filter((user) => user.fullName.toLowerCase().includes(searchTerm.toLowerCase()));

  if (loadingUsers) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[calc(100vh-280px)] bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
      <div className={`w-full md:w-80 lg:w-96 border-r border-slate-200 flex flex-col ${selectedUser ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t('messages.search_users')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm italic">{t('messages.no_users_found')}</div>
          ) : (
            filteredUsers.map((user) => {
              const online = isUserOnline(user.lastSeenAt);
              return (
                <button
                  key={user.id}
                  onClick={() => setSelectedUser(user)}
                  className={`w-full p-4 flex items-start gap-3 hover:bg-slate-50 transition-colors border-b border-slate-50 ${
                    selectedUser?.id === user.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                      <User className="w-6 h-6" />
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                        online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <div className="text-left overflow-hidden min-w-0">
                    <p className="font-bold text-slate-900 text-sm truncate">{user.fullName}</p>
                    <p className="text-xs text-slate-500 truncate capitalize">{user.role}</p>
                    <p className={`text-[11px] truncate ${online ? 'text-emerald-600 font-semibold' : 'text-slate-400'}`}>
                      {formatPresenceLabel(user.lastSeenAt)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className={`flex-1 flex flex-col bg-slate-50 ${!selectedUser ? 'hidden md:flex' : 'flex'}`}>
        {selectedUser ? (
          <>
            <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center gap-3">
              <button onClick={() => setSelectedUser(null)} className="md:hidden p-2 -ml-2 hover:bg-slate-100 rounded-full">
                <ArrowLeft className="w-5 h-5 text-slate-500" />
              </button>
              <div className="relative shrink-0">
                <div className="w-11 h-11 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                  {selectedUser.fullName[0]}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                    isUserOnline(selectedUser.lastSeenAt) ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 truncate">{selectedUser.fullName}</h3>
                <p className={`text-xs ${isUserOnline(selectedUser.lastSeenAt) ? 'text-emerald-600 font-semibold' : 'text-slate-500'}`}>
                  {formatPresenceLabel(selectedUser.lastSeenAt)}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-2 min-h-[420px]">
              {loadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                  <p className="text-sm italic">{t('messages.no_messages_yet')}</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    content={msg.content}
                    senderName={msg.sender_id === userId ? undefined : selectedUser.fullName}
                    createdAt={msg.created_at}
                    isOwn={msg.sender_id === userId}
                    isSeen={msg.is_seen}
                  />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="bg-white p-4 border-t border-slate-200 flex gap-3">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={t('messages.type_message')}
                disabled={isSending}
                className="flex-1 px-4 py-3 bg-slate-100 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm"
              />
              <button
                type="submit"
                disabled={!newMessage.trim() || isSending}
                className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0"
              >
                {isSending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center">
              <User className="w-8 h-8" />
            </div>
            <p className="text-sm italic">{t('messages.select_user_to_start')}</p>
          </div>
        )}
      </div>
    </div>
  );
};
