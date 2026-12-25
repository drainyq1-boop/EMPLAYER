import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = React.memo(() => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-6 left-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1A160B] border border-amber-400/35 text-xs font-medium text-amber-200 shadow-2xl"
    >
      <WifiOff size={14} />
      <span>Нет сети — доступен оффлайн-режим</span>
    </div>
  );
});

OfflineIndicator.displayName = 'OfflineIndicator';
