import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Loader2, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { messagingService } from '../../services/messagingService';
import { Message } from '../../types/messaging';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

interface MessagingDropdownProps {
  centerId: string;
  onClose: () => void;
  onViewAll: () => void;
}

export const MessagingDropdown: React.FC<MessagingDropdownProps> = ({ centerId, onClose, onViewAll }) => {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecent = async () => {
      try {
        const data = await messagingService.getRecentMessages(centerId, 5);
        setMessages(data);
      } catch (error) {
        console.error('Error fetching recent messages:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchRecent();
  }, [centerId]);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between mb-4 px-2">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Flux de discussion</p>
          <h4 className="text-sm font-black text-slate-900 uppercase">{t('messages.title', { defaultValue: 'Messages' })}</h4>
        </div>
        <button onClick={onViewAll} className="text-xs font-bold text-blue-600 hover:underline uppercase tracking-widest">
          {t('common.view_all', { defaultValue: 'Voir tout' })}
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-6" />
            <p className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">{t('common.loading', { defaultValue: 'Chargement...' })}</p>
          </div>
        ) : messages.length > 0 ? (
          messages.map((msg) => (
            <div
              key={msg.id}
              onClick={() => {
                onViewAll();
                onClose();
              }}
              className="group flex items-center justify-between p-5 bg-white hover:bg-slate-50 rounded-[2rem] border border-slate-100 hover:border-blue-100 transition-all cursor-pointer shadow-sm hover:shadow-md"
            >
              <div className="flex items-center gap-5 min-w-0 flex-1">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.5rem] bg-blue-100 text-blue-600 font-black text-lg shadow-inner group-hover:scale-105 transition-transform">
                  {msg.sender?.full_name?.charAt(0) || <User size={24} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <p className="truncate text-xs font-black text-slate-900 uppercase group-hover:text-blue-600 transition-colors">
                      {msg.sender?.full_name || t('common.unknown')}
                    </p>
                  </div>
                  <p className="truncate text-[10px] font-medium text-slate-500 uppercase leading-relaxed">{msg.content}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${msg.chat_type === 'global' ? 'bg-blue-500' : msg.chat_type === 'private' ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
                    <span className="text-[9px] uppercase tracking-[0.1em] font-black text-slate-400">
                      {t(`messages.tabs.${msg.chat_type}`)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 text-right shrink-0 ml-4">
                <div className="hidden sm:block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true, locale: fr })}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="py-20 text-center bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100">
              <MessageSquare size={32} className="text-slate-200 opacity-50" />
            </div>
            <h5 className="text-sm font-black text-slate-400 uppercase tracking-[0.2em]">{t('messages.no_messages_yet', { defaultValue: 'Aucun message' })}</h5>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-2">Votre boîte de réception est vide</p>
          </div>
        )}
      </div>

      <div className="mt-8 flex justify-center">
        <button
          onClick={() => {
            onViewAll();
            onClose();
          }}
          className="px-8 py-4 bg-slate-900 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-slate-800 transition-all shadow-xl active:scale-95 flex items-center gap-3"
        >
          {t('messages.go_to_chat', { defaultValue: 'Accéder à la messagerie' })}
        </button>
      </div>
    </div>
  );
};
