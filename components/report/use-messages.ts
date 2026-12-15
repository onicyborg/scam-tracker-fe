'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Message } from '@/lib/types';

type Page = { items: Message[]; hasMore: boolean };

/** Loads the discussion only once `enabled` turns true (the tab was opened), then keeps it fresh. */
export function useMessages(code: string, enabled = true) {
  const [messages, setMessages] = useState<Message[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef<string | undefined>(undefined);
  // A ref, so the socket subscription that calls fresh() does not reconnect when the tab is first opened.
  const active = useRef(enabled);
  useEffect(() => { active.current = enabled; }, [enabled]);
  const merge = useCallback((incoming: Message[], position: 'append' | 'prepend') => {
    setMessages(current => {
      const known = new Map((current ?? []).map(m => [m.id, m]));
      for (const message of incoming) known.set(message.id, message);
      const list = [...known.values()].sort((a, b) => a.id.localeCompare(b.id));
      latest.current = list.at(-1)?.id;
      return list;
    });
    void position;
  }, []);
  const load = useCallback(async () => {
    try { const page = await api<Page>(`/reports/${code}/messages`); setHasMore(page.hasMore); setMessages([]); merge(page.items, 'append'); setError(''); }
    catch (cause) { setError(errorMessage(cause)); }
  }, [code, merge]);
  const fresh = useCallback(async () => {
    if (!active.current) return;
    if (!latest.current) return load();
    try { const page = await api<Page>(`/reports/${code}/messages?after=${latest.current}`); merge(page.items, 'append'); } catch { /* next event retries */ }
  }, [code, load, merge]);
  const older = useCallback(async () => {
    const first = messages?.[0]?.id;
    if (!first) return;
    const page = await api<Page>(`/reports/${code}/messages?before=${first}`);
    setHasMore(page.hasMore); merge(page.items, 'prepend');
  }, [code, merge, messages]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; state is set after the request resolves.
  useEffect(() => { if (enabled) void load(); }, [load, enabled]);
  return { messages, hasMore, error, fresh, older, reloadAll: load, merge };
}

