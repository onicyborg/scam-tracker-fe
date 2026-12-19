'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Info, MessageSquareWarning, MessagesSquare } from 'lucide-react';
import { sileo } from 'sileo';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ApiError, api, errorMessage } from '@/lib/api';
import { formatMonth } from '@/lib/format';
import type { PublicSource } from '@/lib/types';

const sourceLabel: Record<PublicSource['source'], string> = { FACEBOOK_GROUP: 'grup Facebook' };

/**
 * Public-source cases next to a check result. They are not reports: the wording stays neutral, names no owner
 * and says plainly that the team collected them, with a way to ask for a correction.
 */
export function PublicSources({ items }: { items: PublicSource[] }) {
  const [active, setActive] = useState<PublicSource>();
  if (!items.length) return null;
  return (
    <section aria-labelledby="public-sources-title" className="overflow-hidden rounded-xl border border-warning/40 bg-warning-surface">
      <div className="flex gap-3 p-4">
        <Info className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id="public-sources-title" className="font-semibold leading-snug">Info dari sumber publik</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Data ini pernah disebut dalam unggahan dugaan penipuan yang disertai bukti transfer. Tim ScamTracker mencatatnya dari unggahan publik.
            Ini bukan laporan langsung dari korban di ScamTracker dan bukan putusan.
          </p>
        </div>
      </div>
      <ul className="divide-y border-t bg-background/40">
        {items.map(item => (
          <li key={item.id} className="flex flex-col gap-3 p-4">
            <div className="min-w-0 text-sm">
              <p className="text-xs text-muted-foreground">Unggahan di {sourceLabel[item.source]} · {formatMonth(item.postedMonth)}</p>
              <p className="mt-0.5 font-medium">{item.modus}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.code && <Button asChild size="sm"><Link href={'/sumber/' + item.code}><MessagesSquare className="size-4" /> Diskusi & canvas</Link></Button>}
              <Button size="sm" variant="outline" onClick={() => setActive(item)}>
                <MessageSquareWarning className="size-4" /> Ajukan koreksi
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <CorrectionDialog item={active} onClose={() => setActive(undefined)} />
    </section>
  );
}

/** Asks the team to review a case; `item` is the case (its id), from the checker or from its room. */
export function CorrectionDialog({ item, onClose }: { item?: { id: string }; onClose(): void }) {
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  function close() { setReason(''); setError(''); setNeedsLogin(false); onClose(); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!item) return;
    setPending(true); setError('');
    try {
      await api(`/public-sources/${item.id}/corrections`, { body: { reason } });
      sileo.success({ title: 'Permintaan koreksi terkirim', description: 'Tim kami akan meninjaunya dan mengabarimu lewat notifikasi.' });
      close();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) setNeedsLogin(true);
      else setError(errorMessage(cause));
    } finally { setPending(false); }
  }
  return (
    <Dialog open={!!item} onOpenChange={open => { if (!open) close(); }} title="Ajukan koreksi"
      description="Kalau data ini keliru, misalnya rekeningmu salah dicatat atau kasusnya sudah selesai, jelaskan di sini. Tim ScamTracker akan meninjau dan bisa menyembunyikannya.">
      {needsLogin ? (
        <div className="space-y-3 text-sm">
          <p>Masuk dulu agar kami bisa mengabarimu hasil peninjauannya.</p>
          <div className="flex gap-2"><Button asChild><Link href="/masuk">Masuk</Link></Button><Button asChild variant="outline"><Link href="/daftar">Buat akun</Link></Button></div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="st-field">
            <label htmlFor="correction-reason">Penjelasan</label>
            <textarea id="correction-reason" className="st-textarea" required minLength={20} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)}
              placeholder="Contoh: rekening ini milik saya dan tidak terkait unggahan tersebut, atau masalahnya sudah selesai baik-baik." />
          </div>
          {error && <p role="alert" className="st-error">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending || reason.trim().length < 20}>{pending ? 'Mengirim…' : 'Kirim permintaan koreksi'}</Button>
        </form>
      )}
    </Dialog>
  );
}
