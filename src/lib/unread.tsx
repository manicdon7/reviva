import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { myConversations } from './api';
import { subscribe } from './realtime';

type UnreadState = { unread: boolean; refresh: () => void };
const UnreadContext = createContext<UnreadState>({ unread: false, refresh: () => {} });

/** Whether any chat has a message you have not read. Updates live while the app is open. */
export function UnreadProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [unread, setUnread] = useState(false);

  const refresh = useCallback(() => {
    if (!enabled) return;
    myConversations()
      .then((list) => setUnread(list.some((c) => c.unread)))
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    return subscribe((e) => {
      if (e.type === 'message') refresh();
    });
  }, [enabled, refresh]);

  const value = useMemo(() => ({ unread: enabled && unread, refresh }), [enabled, unread, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export const useUnread = () => useContext(UnreadContext);
