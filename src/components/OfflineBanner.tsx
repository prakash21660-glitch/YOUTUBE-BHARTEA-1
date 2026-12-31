import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="flex items-center justify-center gap-2 border-b border-black/10 bg-neutral-200/90 px-4 py-1.5 text-xs font-medium text-neutral-800 dark:border-white/10 dark:bg-[rgba(60,60,60,0.5)] dark:text-neutral-100">
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Offline mode — Turn on internet to load POST, ANIMATION &amp; VIDEO</span>
    </div>
  );
};
