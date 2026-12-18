import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchUnreadCount, subscribeToMessages } from './messages';

/**
 * Follows the store's messages live. version changes whenever something may be
 * new (also when the app comes back to the front), so views showing messages
 * reload; unread is the number of customer messages nobody has opened.
 */
export function useMessageUpdates(): { version: number; unread: number } {
  const [version, setVersion] = useState(0);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const unsubscribe = subscribeToMessages(bump);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') bump();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchUnreadCount()
      .then((count) => {
        if (!cancelled) setUnread(count);
      })
      .catch(() => {
        // Offline: keep the count we have.
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return { version, unread };
}
