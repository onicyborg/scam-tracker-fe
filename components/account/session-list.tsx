'use client';

import { sileo } from 'sileo';

import { useEffect, useState } from 'react';
import { Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Session = { id: string; createdAt: string; current: boolean };
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function SessionList() {
  const [sessions, setSessions] = useState<Session[]>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/me/sessions', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error();
        setSessions(await response.json());
      })
      .catch(() => { if (!controller.signal.aborted) setError('Sesi belum bisa dimuat.'); });
    return () => controller.abort();
  }, []);

  async function revoke(id: string) {
    setPending(id);
    setError('');
    try {
      const response = await fetch('/api/v1/me/sessions/revoke', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error();
      sileo.success({ title: 'Sesi dicabut' });
      setSessions(current => current?.filter(session => session.id !== id));
    } catch {
      setError('Sesi belum bisa dicabut. Coba lagi.');
    } finally {
      setPending('');
    }
  }

  return (
    <section className="security-panel space-y-3" aria-labelledby="session-title">
      <h2 id="session-title"><Monitor size={20} aria-hidden="true" /> Sesi aktif</h2>
      {error && <p className="text-destructive" role="alert">{error}</p>}
      {!sessions && !error && <p role="status">Memuat sesi…</p>}
      {sessions && (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {sessions.map(session => (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <span><strong className="block text-sm">{session.current ? 'Sesi ini' : 'Sesi lain'}</strong><span className="text-sm text-muted-foreground">{date.format(new Date(session.createdAt))}</span></span>
              {!session.current && <Button variant="outline" size="sm" disabled={!!pending} onClick={() => void revoke(session.id)}>Cabut sesi</Button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
