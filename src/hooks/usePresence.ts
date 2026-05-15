import { useEffect } from 'react';
import { updateUserPresence } from '@/src/services/astaService';

export function usePresence(enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return;

    // Update presence on mount
    updateUserPresence().catch(err => console.warn('[presence] failed to update initial presence', err));

    // Periodic update every 60 seconds
    const intervalId = setInterval(() => {
      updateUserPresence().catch(err => console.warn('[presence] failed to update periodic presence', err));
    }, 60000);

    // Also update on visibility change (re-focused tab)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateUserPresence().catch(err => console.warn('[presence] failed to update on visibility change', err));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled]);
}
