'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, FolderLock, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { caseError, displayDay, roleLabels, runCase, type CaseSummary, type Page } from './api';

export function CaseList() {
  const router = useRouter();
  const [items, setItems] = useState<CaseSummary[]>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    runCase<Page<CaseSummary>>().then(page => {
      if (live) { setItems(page.items); setCursor(page.nextCursor); }
    }).catch(error => { if (live) setError(caseError(error)); });
    return () => { live = false; };
  }, []);

  async function loadNext() {
    if (!cursor) return;
    setBusy(true);
    setError('');
    try {
      const page = await runCase<Page<CaseSummary>>('?before=' + cursor);
      setItems(current => [...(current ?? []), ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) { setError(caseError(error)); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await open('', { title: data.get('title'), description: data.get('description') });
  }

  async function open(path: string, data: object) {
    setBusy(true);
    setError('');
    try {
      const result = await runCase<{ id: string }>(path, 'POST', data);
      router.push('/kasus/' + result.id);
    } catch (error) { setError(caseError(error)); setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Kasus saya</h1>
          <p className="mt-1 text-sm text-muted-foreground">Susun sumber, hubungan, dan kronologi dalam kasus privat.</p>
        </div>
        <Button onClick={() => setShowForm(value => !value)} aria-expanded={showForm} aria-controls="case-create">
          <Plus aria-hidden="true" /> Kasus baru
        </Button>
      </header>
      {error && <p className="rounded-lg border border-destructive/30 bg-card p-3 text-sm text-destructive" role="alert">
        {error} {error === 'Masuk untuk membuka kasus.' && <Link className="underline" href="/masuk">Masuk</Link>}
      </p>}
      {showForm && <form id="case-create" onSubmit={save} className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Buat kasus privat</h2>
        <div className="space-y-1.5"><Label htmlFor="case-title">Judul kasus</Label><Input id="case-title" name="title" maxLength={120} required autoFocus /></div>
        <div className="space-y-1.5"><Label htmlFor="case-description">Ringkasan (opsional)</Label><Textarea id="case-description" name="description" maxLength={2000} /></div>
        <Button disabled={busy} type="submit">Buat kasus</Button>
      </form>}
      {!items && !error && <p role="status" className="text-sm text-muted-foreground">Memuat kasus…</p>}
      {items?.length === 0 && <div className="rounded-xl border bg-card p-6">
        <FolderLock aria-hidden="true" className="mb-3 size-6 text-primary" />
        <h2 className="font-semibold">Belum ada kasus</h2>
        <p className="mt-1 text-sm text-muted-foreground">Buat kasus baru atau terima undangan dari pemilik kasus.</p>
      </div>}
      {items && items.length > 0 && <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <div className="min-w-0">
            <p className="break-words font-semibold">{item.title}</p>
            <p className="text-sm text-muted-foreground">{roleLabels[item.role]} · {item.accepted ? displayDay(item.updatedAt) : 'Undangan menunggu'}</p>
          </div>
          {item.accepted
            ? <Button asChild variant="ghost"><Link aria-label={`Buka ${item.title}`} href={'/kasus/' + item.id}>Buka <ArrowRight aria-hidden="true" /></Link></Button>
            : <Button disabled={busy} variant="outline" onClick={() => open('/' + item.id + '/invitation', {})}>Terima undangan</Button>}
        </li>)}
      </ul>}
      {cursor && <Button variant="outline" onClick={loadNext} disabled={busy}>Muat kasus lainnya</Button>}
    </div>
  );
}
