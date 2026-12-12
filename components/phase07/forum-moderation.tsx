'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Page } from '@/components/cases/api';
import { FormMessage, PageHeading, phaseError, phaseRequest, phaseWrite, usePhaseData } from './api';
import { forumStatus, type ForumPost } from './forum';

type QueueItem = ForumPost & { flags: number };
const actions = { APPROVE: 'Setujui versi ini', REJECT: 'Tolak revisi', HIDE: 'Sembunyikan kiriman', RESTORE: 'Pulihkan kiriman', DISMISS_FLAGS: 'Tutup laporan forum' };

export function ForumModeration() {
  const queue = usePhaseData<Page<QueueItem>>('/admin/forum');
  const [selection, setSelection] = useState('');
  const [items, setItems] = useState<QueueItem[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [idInput, setIdInput] = useState('');
  const detail = usePhaseData<ForumPost & { flags: { reason: string }[] }>(selection ? '/admin/forum/' + selection : null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail.value) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setNotice(''); setError(''); setBusy(true);
    try {
      await phaseWrite('/admin/forum/' + selection + '/review', 'POST', {
        expectedVersion: detail.value.version, decision: values.get('decision'), reason: values.get('reason'),
      });
      form.reset(); setNotice('Keputusan dicatat.'); detail.reload(); queue.reload(); setItems([]); setCursor(undefined);
    } catch (error) { setError(phaseError(error)); }
    finally { setBusy(false); }
  }

  async function more() {
    try {
      const result = await phaseRequest<Page<QueueItem>>('/admin/forum?cursor=' + (cursor ?? queue.value?.nextCursor));
      setItems(current => [...current, ...result.items]); setCursor(result.nextCursor ?? ''); setError('');
    } catch (error) { setError(phaseError(error)); }
  }

  return <section className="space-y-4">
    <PageHeading title="Moderasi forum" description="Tinjau revisi tertahan, laporan komunitas, dan visibilitas kiriman." />
    <FormMessage error={error || queue.error || detail.error} message={notice} />
    <div className="grid gap-4 lg:grid-cols-[minmax(14rem,24rem)_minmax(0,1fr)]">
      <div className="space-y-3">
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setSelection(idInput.trim()); }}>
          <label className="grid min-w-44 flex-1 gap-1 text-sm font-medium">ID kiriman
            <input value={idInput} onChange={event => setIdInput(event.target.value)} className="h-9 rounded-md border bg-card px-2" maxLength={36} />
          </label>
          <Button type="submit" variant="outline" disabled={!idInput.trim()}>Cari</Button>
        </form>
        <ul className="divide-y rounded-xl border bg-card">
          {[...(queue.value?.items ?? []), ...items].map(item => <li key={item.id} className="p-3">
            <button type="button" className="w-full text-left" onClick={() => setSelection(item.id)} aria-pressed={item.id === selection}>
              <span className="block break-words font-medium">{item.title || 'Komentar oleh ' + item.alias}</span>
              <span className="text-sm text-muted-foreground">{forumStatus[item.state]} · {item.flags} laporan</span>
            </button>
          </li>)}
          {queue.value?.items.length === 0 && <li className="p-4 text-sm text-muted-foreground">Antrean kosong.</li>}
        </ul>
        {(cursor ?? queue.value?.nextCursor) && <Button variant="outline" onClick={more}>Muat berikutnya</Button>}
      </div>
      {detail.value && <div className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="break-words text-xl font-semibold">{detail.value.title || 'Komentar'}</h2>
        <p className="text-xs text-muted-foreground">{detail.value.alias} · Versi {detail.value.version} · {detail.value.hidden ? 'Disembunyikan' : forumStatus[detail.value.state]}</p>
        <p className="whitespace-pre-line break-words">{detail.value.body}</p>
        {detail.value.flags.length > 0 && <div className="space-y-1 border-y py-2 text-sm">
          <h3 className="font-medium">Alasan pelaporan</h3>
          <ul className="list-disc space-y-1 pl-5">{detail.value.flags.map((flag, i) => <li key={i} className="break-words">{flag.reason}</li>)}</ul>
        </div>}
        {detail.value.mine ? <p className="text-sm text-muted-foreground">Kirimanmu perlu ditinjau oleh moderator lain.</p>
          : <form onSubmit={decide} key={selection + detail.value.state} className="space-y-3">
            <label className="grid gap-1.5 text-sm font-medium">Keputusan forum
              <NativeSelect name="decision" required>
                <NativeSelectOption value="">Pilih keputusan</NativeSelectOption>
                {Object.entries(actions).map(([value, label]) => <NativeSelectOption value={value} key={value}>{label}</NativeSelectOption>)}
              </NativeSelect>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">Alasan keputusan<Textarea name="reason" minLength={4} maxLength={600} required /></label>
            <Button disabled={busy} type="submit">Simpan keputusan</Button>
          </form>}
      </div>}
    </div>
  </section>;
}
