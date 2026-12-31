import React from 'react';
import { ArrowLeft, X } from 'lucide-react';

interface NotificationsPageProps {
  onClose: () => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onClose }) => (
  <div className="flex flex-1 flex-col overflow-hidden bg-[#f2f3f5] dark:bg-[#141414]">
    <header className="flex h-10 shrink-0 items-center justify-between border-b border-slate-700/70 bg-[#1e293b] px-3 text-white shadow-sm dark:border-white/15 dark:bg-[#2a3140] sm:h-11 sm:px-6">
      <button
        type="button"
        onClick={onClose}
        aria-label="Back"
        title="Back"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-white transition-colors hover:bg-white/12 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer touch-manipulation sm:h-9 sm:w-9"
      >
        <ArrowLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        title="Close"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-white transition-colors hover:bg-white/12 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer touch-manipulation sm:h-9 sm:w-9"
      >
        <X className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </header>

    <main
      aria-label="Notifications"
      className="flex-1 overflow-y-auto bg-[#f2f3f5] dark:bg-[#141414]"
    />
  </div>
);
