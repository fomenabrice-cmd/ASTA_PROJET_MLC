import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Send, Users, ChevronLeft, ChevronRight, LayoutList, MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AppUser } from '../../types/asta';
import { messagingService } from '../../services/messagingService';
import { ChatParticipant, SessionChatSummary } from '../../types/messaging';
import { useSessionMessages } from '../../hooks/useSessionMessages';
import { MessageBubble } from './MessageBubble';
import { formatPresenceLabel, isUserOnline } from '../../lib/presence';
import { motion, AnimatePresence } from 'framer-motion';

interface SessionChatProps {
  centerId: string;
  user: AppUser;
}

export const SessionChat: React.FC<SessionChatProps> = ({ centerId, user }) => {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<SessionChatSummary[]>([]);
  const [participants, setParticipants] = useState<ChatParticipant[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const selectedSession = useMemo(
    () => sessions.find((session) => session.id === selectedSessionId) || null,
    [selectedSessionId, sessions]
  );

  const { messages, loading: loadingMessages, sendSessionMessage } = useSessionMessages(
    centerId,
    user.id,
    selectedSessionId || undefined
  );

  useEffect(() => {
    let active = true;

    const loadSessions = async () => {
      try {
        const data = await messagingService.getAccessibleSessions(centerId, user);
        if (!active) return;
        setSessions(data);
        setSelectedSessionId((current) => current && data.some((session) => session.id === current) ? current : data[0]?.id || null);
      } catch (error) {
        console.error('Error fetching sessions for chat:', error);
      } finally {
        if (active) {
          setLoadingSessions(false);
        }
      }
    };

    loadSessions();
    return () => {
      active = false;
    };
  }, [centerId, user]);

  useEffect(() => {
    if (!selectedSessionId) {
      setParticipants([]);
      return;
    }

    let active = true;

    const loadParticipants = async () => {
      setLoadingParticipants(true);
      try {
        const data = await messagingService.getSessionParticipants(centerId, selectedSessionId);
        if (active) {
          setParticipants(data);
        }
      } catch (error) {
        console.error('Error fetching session participants:', error);
      } finally {
        if (active) {
          setLoadingParticipants(false);
        }
      }
    };

    loadParticipants();
    const interval = window.setInterval(loadParticipants, 30000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [centerId, selectedSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      await sendSessionMessage(newMessage);
      setNewMessage('');
    } finally {
      setIsSending(false);
    }
  };

  if (loadingSessions) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[calc(100vh-280px)] bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative">
      {/* Sidebar - Retractable */}
      <motion.div 
        animate={{ width: isSidebarCollapsed ? 0 : window.innerWidth >= 1024 ? 384 : 320 }}
        className={`bg-white border-r border-slate-200 flex flex-col overflow-hidden relative transition-all duration-300 ease-in-out`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between min-w-[320px]">
          <div>
            <h3 className="font-black text-slate-900">{t('messages.session_groups')}</h3>
            <p className="text-xs text-slate-500">{t('messages.session_groups_subtitle')}</p>
          </div>
          <button 
            onClick={() => setIsSidebarCollapsed(true)}
            className="p-2 hover:bg-slate-50 rounded-lg text-slate-400 transition-colors hidden md:block"
          >
            <ChevronLeft size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto min-w-[320px]">
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm italic">{t('messages.no_session_available')}</div>
          ) : (
            sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => setSelectedSessionId(session.id)}
                className={`w-full px-5 py-4 text-left border-b border-slate-100 transition-colors ${
                  selectedSessionId === session.id ? 'bg-blue-50 border-r-4 border-r-blue-600' : 'hover:bg-slate-50'
                }`}
              >
                <p className={`font-bold transition-colors ${selectedSessionId === session.id ? 'text-blue-600' : 'text-slate-900'}`}>
                  {session.name}
                </p>
                <p className="text-xs text-slate-500 mt-1">{session.trainingTitle || 'Session ASTA'}</p>
              </button>
            ))
          )}
        </div>
      </motion.div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-slate-50 min-w-0 relative">
        {/* Toggle Expand Button (Visible when sidebar is collapsed) */}
        {isSidebarCollapsed && (
          <button 
            onClick={() => setIsSidebarCollapsed(false)}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-white border border-slate-200 border-l-0 rounded-r-xl p-2.5 shadow-xl text-blue-600 hover:bg-blue-50 transition-all animate-in slide-in-from-left duration-300"
            title="Afficher les groupes"
          >
            <LayoutList size={20} className="mb-1" />
            <ChevronRight size={20} />
          </button>
        )}

        {selectedSession ? (
          <>
            <div className="bg-white px-6 py-4 border-b border-slate-200 shadow-sm z-[5]">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {isSidebarCollapsed && (
                    <button 
                      onClick={() => setIsSidebarCollapsed(false)}
                      className="p-2 bg-slate-50 rounded-lg text-slate-400 hover:text-blue-600 transition-colors md:block hidden"
                    >
                      <LayoutList size={20} />
                    </button>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-black text-slate-900 truncate uppercase tracking-tight">{selectedSession.name}</h3>
                    <p className="text-sm text-slate-500 truncate uppercase text-[10px] font-bold tracking-widest">{selectedSession.trainingTitle || 'Session ASTA'}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] uppercase tracking-[0.2em] font-black text-slate-400">{t('messages.participants')}</p>
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-lg font-black text-slate-900">{participants.length}</span>
                    <Users size={16} className="text-slate-300" />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
                {loadingParticipants ? (
                  <div className="flex items-center gap-2 text-sm text-slate-400 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('messages.loading_participants')}
                  </div>
                ) : participants.length === 0 ? (
                  <div className="text-sm text-slate-400 py-2">{t('messages.no_participants_connected')}</div>
                ) : (
                  participants.map((participant) => {
                    const online = isUserOnline(participant.lastSeenAt);
                    return (
                      <div key={participant.id} className="min-w-[160px] rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2.5 shadow-sm transition-all hover:shadow-md border-b-2 border-b-transparent hover:border-b-blue-400">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-300'}`} />
                          <p className="truncate text-[11px] font-black text-slate-900 uppercase">{participant.fullName}</p>
                        </div>
                        <p className="mt-1 text-[9px] font-bold uppercase text-slate-400 tracking-wider">{participant.role}</p>
                        <p className={`mt-1 text-[9px] font-bold uppercase ${online ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {online ? 'En ligne' : formatPresenceLabel(participant.lastSeenAt)}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 min-h-[420px] custom-scrollbar">
              {loadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-4 bg-white/50 rounded-[3rem] border-2 border-dashed border-slate-200 m-4">
                  <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-sm">
                    <MessageSquare className="w-10 h-10 text-slate-200" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-black uppercase tracking-widest">{t('messages.no_messages_session')}</p>
                    <p className="text-xs font-bold uppercase mt-1 opacity-60">Soyez le premier à envoyer un message !</p>
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    content={message.content}
                    senderName={message.sender_id === user.id ? undefined : message.sender?.full_name || 'Participant'}
                    createdAt={message.created_at}
                    isOwn={message.sender_id === user.id}
                  />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="bg-white p-6 border-t border-slate-100 flex gap-4 shadow-[0_-4px_20px_rgba(0,0,0,0.03)] z-[5]">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={t('messages.type_message')}
                  disabled={isSending}
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-blue-100 focus:border-blue-400 text-sm transition-all font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={!newMessage.trim() || isSending}
                className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 disabled:opacity-50 transition-all shadow-lg shadow-blue-200 active:scale-95 shrink-0"
              >
                {isSending ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-6">
            <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center shadow-xl border border-slate-100">
              <Users className="w-12 h-12 text-blue-100" />
            </div>
            <div className="text-center">
              <p className="text-sm font-black uppercase tracking-[0.2em] text-slate-900">{t('messages.select_session_to_open')}</p>
              <p className="text-xs font-bold uppercase mt-2 text-slate-400">Choisissez un groupe pour commencer la discussion</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
