import React, { useState } from 'react';
import { MessageSquare, Lock, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChatGlobal } from '../../components/messaging/ChatGlobal';
import { PrivateChat } from '../../components/messaging/PrivateChat';
import { SessionChat } from '../../components/messaging/SessionChat';
import { AppUser } from '../../types/asta';

interface MessagingViewProps {
  user: AppUser;
}

export const MessagingView: React.FC<MessagingViewProps> = ({ user }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'global' | 'private' | 'session'>('global');

  const centerId = user.centerId || '';
  const userId = user.id;

  if (!centerId) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-200px)]">
        <div className="text-center p-8 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md">
          <p className="text-slate-600">{t('messages.not_available')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900">{t('messages.title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('messages.subtitle')}</p>
        </div>

        <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm w-fit">
          <button
            onClick={() => setActiveTab('global')}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === 'global'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            <MessageSquare size={16} />
            {t('messages.tabs.global', { defaultValue: 'Global' })}
          </button>
          <button
            onClick={() => setActiveTab('private')}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === 'private'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Lock size={16} />
            {t('messages.tabs.private', { defaultValue: 'Prive' })}
          </button>
          <button
            onClick={() => setActiveTab('session')}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === 'session'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users size={16} />
            {t('messages.tabs.session', { defaultValue: 'Session' })}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {activeTab === 'global' && <ChatGlobal centerId={centerId} userId={userId} />}
        {activeTab === 'private' && <PrivateChat centerId={centerId} userId={userId} />}
        {activeTab === 'session' && <SessionChat centerId={centerId} user={user} />}
      </div>
    </div>
  );
};
