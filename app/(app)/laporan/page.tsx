'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Compass, FilePlus2, Search } from 'lucide-react';
import { EmptyState, ReportCard } from '@/components/app/report-card';
import { loadReference } from '@/components/app/checker';
import { Page, PageHeader } from '@/components/app/shell';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import type { Reference, ReportSummary } from '@/lib/types';

type List = { items: ReportSummary[]; nextCursor: string | null };

export default function BrowsePage() {
  const [reference, setReference] = useState<Reference>();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [category, setCategory] = useState('');
  const [result, setResult] = useState<{ key: string; list: List }>();
  const key = submitted + '\u0000' + category;
  const list = result?.key === key ? result.list : undefined;
  const setList = (next: List) => setResult({ key, list: next });
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => { void loadReference().then(setReference).catch(() => undefined); }, []);
  useEffect(() => {
    const params = new URLSearchParams();
    if (submitted) params.set('q', submitted);
    if (category) params.set('category', category);
    const current = submitted + '\u0000' + category;
    api<List>('/reports?' + params).then(next => { setResult({ key: current, list: next }); setError(''); }).catch(cause => setError(errorMessage(cause)));
  }, [submitted, category]);

  async function more() {
    if (!list?.nextCursor) return;
    setLoadingMore(true);
    const params = new URLSearchParams({ cursor: list.nextCursor });
    if (submitted) params.set('q', submitted);
    if (category) params.set('category', category);
    try {
      const next = await api<List>('/reports?' + params);
      setList({ items: [...list.items, ...next.items], nextCursor: next.nextCursor });
    } catch (cause) { setError(errorMessage(cause)); } finally { setLoadingMore(false); }
  }

  return (
    <Page>
      <PageHeader eyebrow="Laporan publik" title="Jelajahi laporan"
        description="Setiap laporan punya canvas Intelligence dan ruang diskusi. Buka laporan untuk melihat bukti, informasi terkait pelaku, dan ikut membantu."
        actions={<Button asChild><Link href="/lapor"><FilePlus2 className="size-4" /> Buat laporan</Link></Button>} />
      <form className="st-card mb-5 flex flex-col gap-2 p-2 sm:flex-row sm:items-center" onSubmit={event => { event.preventDefault(); setSubmitted(query.trim()); }} role="search">
        <label htmlFor="cari" className="sr-only">Cari laporan</label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input id="cari" type="search" className="st-input pl-10" placeholder="Cari judul, kronologi, atau kode laporan (ST…)" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <label htmlFor="kategori" className="sr-only">Kategori</label>
        <select id="kategori" className="st-select sm:w-60 sm:shrink-0" value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Semua kategori</option>
          {reference?.categories.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </select>
        <Button type="submit" className="h-11 px-5"><Search className="size-4" aria-hidden="true" /> Cari</Button>
      </form>
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {!list && !error && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-44 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />)}</div>}
      {list && !list.items.length && <EmptyState icon={Compass} title={submitted || category ? 'Tidak ada laporan yang cocok' : 'Belum ada laporan'}
        action={<Button asChild><Link href="/lapor">Buat laporan pertama</Link></Button>}>
        {submitted || category ? 'Coba kata kunci lain atau hapus filter kategori.' : 'Jadilah yang pertama membagikan pengalaman agar orang lain bisa lebih waspada.'}
      </EmptyState>}
      {list && list.items.length > 0 && <>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.items.map(report => <ReportCard key={report.code} report={report} />)}</div>
        {list.nextCursor && <div className="mt-6 text-center"><Button variant="outline" onClick={() => void more()} disabled={loadingMore}>{loadingMore ? 'Memuat…' : 'Muat lebih banyak'}</Button></div>}
      </>}
    </Page>
  );
}
