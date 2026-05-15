import React from 'react';
import { Check, CheckCheck } from 'lucide-react';

interface MessageBubbleProps {
  content: string;
  senderName?: string;
  createdAt: string;
  isOwn?: boolean;
  isSeen?: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  content,
  senderName,
  createdAt,
  isOwn,
  isSeen
}) => {
  const time = new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} mb-4`}>
      {senderName && !isOwn && (
        <span className="text-xs text-slate-500 mb-1 ml-2 font-medium">{senderName}</span>
      )}
      <div
        className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm ${
          isOwn
            ? 'bg-blue-600 text-white rounded-tr-none shadow-sm'
            : 'bg-white text-slate-900 border border-slate-200 rounded-tl-none shadow-sm'
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{content}</p>
        <div className={`flex items-center gap-1 mt-1 justify-end ${isOwn ? 'text-blue-100' : 'text-slate-400'}`}>
          <span className="text-[10px]">{time}</span>
          {isOwn && (
            isSeen ? <CheckCheck size={12} className="text-white" /> : <Check size={12} className="text-blue-200" />
          )}
        </div>
      </div>
    </div>
  );
};
