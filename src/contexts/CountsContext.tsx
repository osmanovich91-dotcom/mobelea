import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { unreadCount } from '../services/messages';
import { unreadNotificationCount } from '../services/notifications';

interface CountsValue {
  unreadMessages: number;
  unreadNotifications: number;
  refresh: () => void;
}

const CountsContext = createContext<CountsValue>({ unreadMessages: 0, unreadNotifications: 0, refresh: () => undefined });

/** Unread message / notification badges, kept live with Supabase Realtime. */
export function CountsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ unreadMessages: 0, unreadNotifications: 0 });

  const refresh = useCallback(() => {
    if (!user) {
      setCounts({ unreadMessages: 0, unreadNotifications: 0 });
      return;
    }
    Promise.all([unreadCount(), unreadNotificationCount(user.id)])
      .then(([m, n]) => setCounts({ unreadMessages: m, unreadNotifications: n }))
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    refresh();
    if (!user) return;
    const channel = supabase
      .channel(`counts:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, refresh)
      .subscribe();
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      void supabase.removeChannel(channel);
    };
  }, [user, refresh]);

  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);
  return <CountsContext.Provider value={value}>{children}</CountsContext.Provider>;
}

export const useCounts = () => useContext(CountsContext);
