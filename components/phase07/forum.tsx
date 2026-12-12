'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Flag, MessageSquareText, Plus, Quote } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { displayDay, type Page } from '@/components/cases/api';
import { FormMessage, PageHeading, phaseError, phaseRequest, phaseWrite, usePhaseData } from './api';

export type ForumPost = {
  id: string; threadId: string | null; version: number; title: string; body: string; alias: string;
  createdAt: string; state: 'VISIBLE' | 'PENDING' | 'REJECTED'; mine: boolean; publishedVersion?: number | null;
  hidden?: boolean; quote?: { id: string; body: string };
};
export const forumStatus = { VISIBLE: 'Tayang', PENDING: 'Menunggu moderasi', REJECTED: 'Revisi ditolak' };

function Compose({ path, thread = false, editing, quote, extras = {}, done, cancel }: {
  path: string; thread?: boolean; editing?: ForumPost; quote?: ForumPost; extras?: object;
  done(result: { id: string; state: ForumPost['state'] }): void; cancel?(): void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setError('');
    setBusy(true);
    try {
      const result = await phaseWrite<{ id: string; state: ForumPost['state'] }>(path, editing ? 'PATCH' : 'POST', {
        ...extras, ...(thread ? { title: fields.get('title') } : {}), body: fields.get('body'),
        ...(editing ? { expectedVersion: editing.version } : {}), ...(quote ? { quoteId: quote.id } : {}),
      });
      form.reset();
      done(result);
    } catch (error) { setError(phaseError(error)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
    <h2 className="font-semibold">{editing ? 'Ubah kiriman' : thread ? 'Mulai diskusi' : 'Tulis komentar'}</h2>
    <FormMessage error={error} />
    {error.startsWith('Masuk') && <Link href="/masuk" className="text-sm font-medium text-primary underline">Masuk ke ScamTracker</Link>}
    {quote && <blockquote className="rounded-md bg-muted p-3 text-sm break-words">
      <p className="font-medium">Mengutip {quote.alias}</p><p className="mt-1 line-clamp-3 whitespace-pre-line">{quote.body}</p>
    </blockquote>}
    {thread && <label className="grid gap-1.5 text-sm font-medium">Judul diskusi
      <Input name="title" maxLength={140} required defaultValue={editing?.title} />
    </label>}
    <label className="grid gap-1.5 text-sm font-medium">{thread ? 'Isi diskusi' : 'Isi komentar'}
      <Textarea name="body" rows={4} maxLength={4000} required defaultValue={editing?.body} aria-describedby="forum-source-guidance" />
    </label>
    <p className="text-xs text-muted-foreground" id="forum-source-guidance">Jaga data pribadi. Gunakan teks biasa dan bahas pengalaman tanpa menyebut identitas orang lain.</p>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy} type="submit">{busy ? 'Mengirim…' : editing ? 'Simpan revisi' : thread ? 'Kirim diskusi' : 'Kirim komentar'}</Button>
      {cancel && <Button type="button" variant="ghost" onClick={cancel}>Batal</Button>}
    </div>
  </form>;
}

export function Forum({ caseId }: { caseId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState(false);
  const [extra, setExtra] = useState<ForumPost[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [issue, setIssue] = useState('');
  const [selected, setSelected] = useState<string>();
  const path = '/threads' + (caseId ? '?caseId=' + caseId : '');
  const data = usePhaseData<Page<ForumPost>>(path);
  async function loadMore() {
    try {
      const result = await phaseRequest<Page<ForumPost>>(path + (caseId ? '&' : '?') + 'cursor=' + (cursor ?? data.value?.nextCursor));
      setExtra(items => [...items, ...result.items]); setCursor(result.nextCursor ?? ''); setIssue('');
    } catch (error) { setIssue(phaseError(error)); }
  }
  if (caseId && selected) return <ForumThread id={selected} back={() => { setSelected(undefined); data.reload(); }} />;
  const threads = [...(data.value?.items ?? []), ...extra];
  return <section className="mx-auto max-w-5xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeading title={caseId ? 'Diskusi kasus' : 'Forum komunitas'} description={caseId
        ? 'Diskusikan sumber dan langkah berikutnya bersama anggota kasus.'
        : 'Bahas keamanan transaksi dan bagikan pengalaman yang dapat membantu anggota lain.'} />
      <Button onClick={() => setForm(value => !value)} aria-expanded={form}><Plus aria-hidden="true" /> Diskusi baru</Button>
    </div>
    <FormMessage error={issue || data.error} />
    {form && <Compose path="/threads" thread extras={caseId ? { caseId } : {}} cancel={() => setForm(false)} done={result => {
      setForm(false);
      if (caseId) setSelected(result.id);
      else router.push('/forum/' + result.id);
    }} />}
    {!data.value && !data.error && <p role="status" className="text-sm text-muted-foreground">Memuat diskusi…</p>}
    {data.value && !threads.length && <div className="rounded-xl border bg-card p-6">
      <MessageSquareText className="mb-2 size-6 text-primary" aria-hidden="true" />
      <h2 className="font-semibold">Belum ada diskusi</h2>
    </div>}
    {threads.length > 0 && <ul className="divide-y rounded-xl border bg-card">
      {threads.map(post => <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-semibold">{post.title}</h2>
          <p className="text-sm text-muted-foreground">{post.alias} · {displayDay(post.createdAt)}</p>
          {post.mine && post.state !== 'VISIBLE' && <p className="mt-1 text-sm text-amber-800">{forumStatus[post.state]}</p>}
        </div>
        {caseId
          ? <Button variant="ghost" onClick={() => setSelected(post.id)}>Buka diskusi <ArrowUpRight aria-hidden="true" /></Button>
          : <Button asChild variant="ghost"><Link href={'/forum/' + post.id} aria-label={'Buka ' + post.title}>Buka diskusi <ArrowUpRight aria-hidden="true" /></Link></Button>}
      </li>)}
    </ul>}
    {(cursor ?? data.value?.nextCursor) && <Button variant="outline" onClick={loadMore}>Muat diskusi lainnya</Button>}
  </section>;
}

function FlagForm({ id, done }: { id: string; done(): void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason');
    setBusy(true); setError('');
    try { await phaseWrite('/posts/' + id + '/flags', 'POST', { reason }); done(); }
    catch (error) { setError(phaseError(error)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-2 rounded-lg border bg-muted/40 p-3">
    <FormMessage error={error} />
    <Label htmlFor={'flag-' + id}>Alasan melaporkan</Label>
    <Textarea id={'flag-' + id} name="reason" maxLength={600} minLength={4} required />
    <Button disabled={busy} type="submit">Kirim laporan forum</Button>
  </form>;
}

function PostCard({ post, onQuote, onEdit, onFlag }: {
  post: ForumPost; onQuote(): void; onEdit(): void; onFlag(): void;
}) {
  return <article className="space-y-2 rounded-xl border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center gap-x-2 text-sm">
      <span className="font-semibold">{post.alias}</span>
      <time dateTime={post.createdAt} className="text-muted-foreground">{displayDay(post.createdAt)}</time>
      {post.mine && (post.hidden || post.state !== 'VISIBLE') && <span className="rounded bg-amber-50 px-1.5 text-amber-900">
        {post.hidden ? 'Disembunyikan' : forumStatus[post.state]}
      </span>}
    </div>
    {post.mine && post.publishedVersion && post.publishedVersion !== post.version && !post.hidden &&
      <p className="text-xs text-muted-foreground">Pembaca masih melihat versi {post.publishedVersion}.</p>}
    {post.quote && <blockquote className="rounded-md bg-muted p-3 text-sm break-words whitespace-pre-line">{post.quote.body}</blockquote>}
    <p className="whitespace-pre-line break-words text-sm leading-relaxed sm:text-base">{post.body}</p>
    <div className="flex flex-wrap gap-1">
      {(!post.mine || post.publishedVersion) && !post.hidden && <Button size="sm" variant="ghost" onClick={onQuote}><Quote aria-hidden="true" /> Kutip</Button>}
      {post.mine ? <Button size="sm" variant="ghost" onClick={onEdit}>Ubah kiriman</Button>
        : <Button size="sm" variant="ghost" onClick={onFlag}><Flag aria-hidden="true" /> Laporkan</Button>}
    </div>
  </article>;
}

export function ForumThread({ id, back }: { id: string; back?(): void }) {
  const data = usePhaseData<{ post: ForumPost } & Page<ForumPost>>('/threads/' + id);
  const [editing, setEditing] = useState<ForumPost>();
  const [quote, setQuote] = useState<ForumPost>();
  const [flag, setFlag] = useState<string>();
  const [notice, setNotice] = useState('');
  const [extra, setExtra] = useState<ForumPost[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [error, setError] = useState('');
  async function more() {
    try {
      const result = await phaseRequest<Page<ForumPost>>('/threads/' + id + '?cursor=' + (cursor ?? data.value?.nextCursor));
      setExtra(items => [...items, ...result.items]); setCursor(result.nextCursor ?? ''); setError('');
    } catch (error) { setError(phaseError(error)); }
  }
  const card = (post: ForumPost) => <div key={post.id} className="space-y-2">
    <PostCard post={post} onQuote={() => { setEditing(undefined); setQuote(post); }} onEdit={() => setEditing(post)} onFlag={() => setFlag(post.id)} />
    {flag === post.id && <FlagForm id={post.id} done={() => { setFlag(undefined); setNotice('Laporan dikirim ke moderator.'); }} />}
    {editing?.id === post.id && <Compose path={'/posts/' + post.id} editing={post} thread={!post.threadId}
      cancel={() => setEditing(undefined)} done={result => {
        setEditing(undefined); setNotice(forumStatus[result.state]); data.reload(); setExtra([]); setCursor(undefined);
      }} />}
  </div>;
  return <section className="mx-auto max-w-3xl space-y-4">
    {back ? <Button variant="ghost" onClick={back}><ArrowLeft aria-hidden="true" /> Diskusi kasus</Button>
      : <Button asChild variant="ghost"><Link href="/forum"><ArrowLeft aria-hidden="true" /> Forum komunitas</Link></Button>}
    <FormMessage error={error || data.error} message={notice} />
    {!data.value && !data.error && <p role="status" className="text-sm text-muted-foreground">Memuat diskusi…</p>}
    {data.value && <>
      <h1 className="break-words text-3xl font-semibold tracking-tight">{data.value.post.title}</h1>
      {card(data.value.post)}
      <h2 className="pt-2 text-lg font-semibold">Komentar</h2>
      {data.value.items.length === 0 && <p className="text-sm text-muted-foreground">Belum ada komentar.</p>}
      {[...data.value.items, ...extra].map(card)}
      {(cursor ?? data.value.nextCursor) && <Button variant="outline" onClick={more}>Muat komentar lainnya</Button>}
      {!data.value.post.hidden && (!data.value.post.mine || !!data.value.post.publishedVersion)
        ? <Compose key={quote?.id ?? 'comment'} path={'/threads/' + id + '/posts'} quote={quote} cancel={quote ? () => setQuote(undefined) : undefined}
          done={result => { setQuote(undefined); setNotice(forumStatus[result.state]); data.reload(); setExtra([]); setCursor(undefined); }} />
        : <p className="text-sm text-muted-foreground">Komentar tersedia setelah thread disetujui.</p>}
    </>}
  </section>;
}
