import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-500/25 bg-amber-950/50 px-4 py-2 text-xs font-medium text-amber-200"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
        <span>
          Offline mode active — locally cached videos and lock-screen playback remain available.
        </span>
      </div>
    </div>
  );
};
