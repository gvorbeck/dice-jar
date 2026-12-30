import { useEffect } from 'react';
import { useToast } from '@dice-jar/browser';

/** GlobalAlerts says that the connection is gone for as long as it lasts. Coming back is news, so it toasts. */
export function useBackOnlineToast() {
  const { addToast } = useToast();
  useEffect(() => {
    const handleOnline = () => addToast("You're back online! Any pending changes will be synced.", 'success');
    addEventListener('online', handleOnline);
    return () => removeEventListener('online', handleOnline);
  }, [addToast]);
}
