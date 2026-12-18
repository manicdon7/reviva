import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getUnreadNotifications, myConversations } from './api';
import { subscribe } from './realtime';

type UnreadState = {
  /** Some chat has a message you have not read. */
  unread: boolean;
  /** How many notifications you have not read. */
  notifications: number;
  refresh: () => void;
  refreshNotifications: () => void;
  setNotifications: (n: number) => void;
};
const UnreadContext = createContext<UnreadState>({
  unread: false,
  notifications: 0,
  refresh: () => {},
  refreshNotifications: () => {},
  setNotifications: () => {},
});

/** What has not been read: chats and notifications. Updates live while the app is open. */
export function UnreadProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [unread, setUnread] = useState(false);
  const [notifications, setNotifications] = useState(0);

  const refresh = useCallback(() => {
    if (!enabled) return;
    myConversations()
      .then((list) => setUnread(list.some((c) => c.unread && !c.muted)))
      .catch(() => {});
  }, [enabled]);

  const refreshNotifications = useCallback(() => {
    if (!enabled) return;
    getUnreadNotifications()
      .then(setNotifications)
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    refreshNotifications();
    return subscribe((e) => {
      if (e.type === 'message') refresh();
      if (e.type === 'notification') setNotifications(e.unread);
    });
  }, [enabled, refresh, refreshNotifications]);

  const value = useMemo(
    () => ({
      unread: enabled && unread,
      notifications: enabled ? notifications : 0,
      refresh,
      refreshNotifications,
      setNotifications,
    }),
    [enabled, unread, notifications, refresh, refreshNotifications],
  );
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export const useUnread = () => useContext(UnreadContext);
