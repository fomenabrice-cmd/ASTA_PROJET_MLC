import { useState, useEffect } from 'react';

export type ConnectivityState = 'online' | 'weak' | 'offline';

export function useConnectivity(): ConnectivityState {
  const [state, setState] = useState<ConnectivityState>('online');

  useEffect(() => {
    const updateState = () => {
      if (!navigator.onLine) {
        setState('offline');
        return;
      }

      // Check for weak connection if Network Information API is available
      // @ts-ignore
      const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      
      if (connection) {
        const { effectiveType, saveData } = connection;
        // Consider 2g or slow-2g as weak, or if data saving is on
        if (effectiveType === 'slow-2g' || effectiveType === '2g' || saveData) {
          setState('weak');
        } else if (effectiveType === '3g') {
          // 3g can be considered weak depending on the requirement, 
          // let's put it as weak for this specific "premium" app requirement
          setState('weak');
        } else {
          setState('online');
        }
      } else {
        // Fallback if API not supported
        setState('online');
      }
    };

    window.addEventListener('online', updateState);
    window.addEventListener('offline', updateState);
    
    // @ts-ignore
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection) {
      connection.addEventListener('change', updateState);
    }

    // Initial check
    updateState();

    return () => {
      window.removeEventListener('online', updateState);
      window.removeEventListener('offline', updateState);
      if (connection) {
        connection.removeEventListener('change', updateState);
      }
    };
  }, []);

  return state;
}
