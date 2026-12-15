'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CornerUpLeft, Flag, GitBranchPlus, Paperclip, Send, X } from 'lucide-react';
import { sileo } from 'sileo';
import { Avatar, PersonaName } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import { api, errorMessage, uploadAccept, uploadFile } from '@/lib/api';
import { fileSize, relative } from '@/lib/format';
import type { Message, ReportDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

type Page = { items: Message[]; hasMore: boolean };

export function useMessages(code: string) {
  const [messages, setMessages] = useState<Message[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef<string | undefined>(undefined);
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
  useEffect(() => { void load(); }, [load]);
  return { messages, hasMore, error, fresh, older, reloadAll: load, merge };
}

export function Discussion({ report, messages: state, onPropose, onFlag, signInHref }: {
  report: ReportDetail; messages: ReturnType<typeof useMessages>;
  onPropose(message: Message): void; onFlag(message: Message): void; signInHref: string;
}) {
  const { messages, hasMore, error, older, merge } = state;
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Message>();
  const [attachment, setAttachment] = useState<{ id: string; name: string }>();
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    const element = list.current;
    if (element && stick.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    if (sending || (!body.trim() && !attachment)) return;
    setSending(true);
    try {
      const message = await api<Message>(`/reports/${report.code}/messages`, { body: { body: body.trim(), replyToId: replyTo?.id ?? null, attachmentId: attachment?.id ?? null, clientKey: crypto.randomUUID() } });
      stick.current = true;
      merge([message], 'append');
      setBody(''); setReplyTo(undefined); setAttachment(undefined);
    } catch (cause) { sileo.error({ title: 'Pesan belum terkirim', description: errorMessage(cause) }); }
    finally { setSending(false); }
  }
  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void send(); }
  }
  async function attach(file: File) {
    setUploading(true);
    try {
      const result = await uploadFile(file, 'CHAT');
      if (result.status !== 'CLEAN') throw new Error(result.note ?? 'Berkas ditolak.');
      setAttachment({ id: result.id, name: file.name });
    } catch (cause) { sileo.error({ title: 'Lampiran gagal', description: cause instanceof Error && cause.message.length > 3 && !('status' in cause) ? cause.message : errorMessage(cause) }); }
    finally { setUploading(false); }
  }

  return (
    <div className="st-card flex h-[min(74dvh,720px)] min-h-[460px] flex-col overflow-hidden">
      <div ref={list} className="flex-1 space-y-1 overflow-y-auto p-3 sm:p-4" onScroll={event => {
        const el = event.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}>
        {hasMore && <div className="pb-2 text-center"><Button size="sm" variant="ghost" onClick={() => void older()}>Muat pesan sebelumnya</Button></div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!messages && !error && <p role="status" className="p-4 text-center text-sm text-muted-foreground">Memuat diskusi…</p>}
        {messages && !messages.length && <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
          <div><p className="font-medium text-foreground">Belum ada diskusi</p><p className="mt-1">Punya pengalaman serupa atau petunjuk baru? Mulai percakapan di sini.</p></div>
        </div>}
        {messages?.map(message => (
          <article key={message.id} id={'pesan-' + message.id} className={cn('group flex gap-3 rounded-lg p-2 hover:bg-muted/50', message.mine && 'bg-accent/25')}>
            <Avatar persona={message.author} size={34} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm"><PersonaName persona={message.author} />
                {message.author.publicId === report.author.publicId && <span className="st-chip !min-h-5 !text-[0.65rem]" data-tone="primary">Pelapor</span>}
                <span className="text-xs text-muted-foreground">{relative(message.createdAt)}</span></p>
              {message.replyTo && <a href={'#pesan-' + message.replyTo.id} className="mt-1 block truncate border-l-2 border-primary/60 pl-2 text-xs text-muted-foreground">
                Membalas @{message.replyTo.alias}: {message.replyTo.hidden ? 'pesan disembunyikan' : message.replyTo.excerpt}</a>}
              {message.hidden && !message.body ? <p className="mt-1 text-sm italic text-muted-foreground">Pesan disembunyikan moderator{message.hiddenReason ? ': ' + message.hiddenReason : ''}.</p>
                : <p className="mt-0.5 whitespace-pre-wrap break-words text-[0.93rem] leading-relaxed">{message.body}</p>}
              {message.attachment && (message.attachment.mime.startsWith('image/')
                ? <a href={'/api/v1/files/' + message.attachment.id} target="_blank" rel="noreferrer" className="mt-2 block w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={'/api/v1/files/' + message.attachment.id} alt={message.attachment.name} className="max-h-56 rounded-lg border" loading="lazy" />
                </a>
                : <a href={'/api/v1/files/' + message.attachment.id + '?download=1'} className="mt-2 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:border-primary">
                  <Paperclip className="size-4" />{message.attachment.name} · {fileSize(message.attachment.size)}</a>)}
              {!message.hidden && report.viewer.signedIn && <div className="mt-1 flex flex-wrap gap-1 opacity-80 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                {report.viewer.canChat && <Button size="xs" variant="ghost" onClick={() => { setReplyTo(message); input.current?.focus(); }}><CornerUpLeft /> Balas</Button>}
                {report.viewer.canPropose && <Button size="xs" variant="ghost" onClick={() => onPropose(message)}><GitBranchPlus /> Jadikan informasi</Button>}
                {!message.mine && <Button size="xs" variant="ghost" onClick={() => onFlag(message)}><Flag /> Laporkan</Button>}
              </div>}
            </div>
          </article>
        ))}
      </div>
      {report.viewer.canChat ? (
        <form onSubmit={send} className="border-t bg-background/40 p-3">
          {replyTo && <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-muted px-2 py-1 text-xs">
            <span className="truncate">Membalas @{replyTo.author.alias}: {replyTo.body.slice(0, 80)}</span>
            <button type="button" onClick={() => setReplyTo(undefined)} aria-label="Batal membalas"><X className="size-4" /></button></div>}
          {attachment && <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-muted px-2 py-1 text-xs">
            <span className="truncate"><Paperclip className="mr-1 inline size-3" />{attachment.name}</span>
            <button type="button" onClick={() => setAttachment(undefined)} aria-label="Hapus lampiran"><X className="size-4" /></button></div>}
          <div className="flex items-end gap-2">
            <label className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border text-muted-foreground hover:text-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary', uploading && 'animate-pulse')} title="Lampirkan gambar atau PDF">
              <Paperclip className="size-4" /><span className="sr-only">Lampirkan berkas</span>
              <input type="file" className="sr-only" accept={uploadAccept} disabled={uploading} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void attach(file); }} />
            </label>
            <label htmlFor="pesan" className="sr-only">Tulis pesan</label>
            <textarea id="pesan" ref={input} rows={1} maxLength={4000} value={body} onChange={event => setBody(event.target.value)} onKeyDown={keys}
              placeholder="Tulis pesan… (Ctrl+Enter untuk kirim)" className="st-textarea !min-h-11 max-h-40 flex-1 !py-2.5" />
            <Button type="submit" size="icon-lg" disabled={sending || uploading || (!body.trim() && !attachment)} aria-label="Kirim pesan"><Send /></Button>
          </div>
          <p className="mt-1.5 text-[0.7rem] text-muted-foreground">Jangan bagikan data pribadi orang lain. Kamu tampil sebagai @persona, bukan nama asli.</p>
        </form>
      ) : (
        <div className="border-t bg-background/40 p-4 text-center text-sm">
          {report.viewer.signedIn ? <p className="text-muted-foreground">Diskusi ditutup untuk laporan ini atau akunmu sedang dibatasi.</p>
            : <p>Semua orang bisa membaca diskusi. <Link href={signInHref} className="font-semibold text-primary underline">Masuk</Link> untuk ikut menulis.</p>}
        </div>
      )}
    </div>
  );
}
