'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { CornerUpLeft, Download, FileSpreadsheet, FileText, Flag, GitBranchPlus, Loader2, Paperclip, Play, Presentation, Send, Upload, X } from 'lucide-react';
import { sileo } from 'sileo';
import { Avatar, PersonaName } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import { Lightbox, isMedia, type MediaFile } from '@/components/ui/lightbox';
import { ApiError, api, chatAccept, errorMessage, fileUrl, uploadFile } from '@/lib/api';
import { fileSize } from '@/lib/format';
import type { Message, ReportDetail } from '@/lib/types';
import { cn } from '@/lib/utils';
import { EmojiPicker } from './emoji-picker';
import type { useMessages } from './use-messages';

type Pending = { key: string; file: File; preview?: string; status: 'uploading' | 'ready'; id?: string };

const day = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const clock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
const dayKey = (value: string) => day.format(new Date(value));
const accepted = chatAccept.split(',');
const videoLimit = 20 * 1024 * 1024, fileLimit = 8 * 1024 * 1024;

function dayLabel(value: string) {
  const label = dayKey(value);
  if (label === dayKey(new Date().toISOString())) return 'Hari ini';
  if (label === dayKey(new Date(Date.now() - 86400000).toISOString())) return 'Kemarin';
  return label;
}

/** Icon, colour and short label for a document attachment. */
function docMeta(mime: string) {
  if (mime === 'application/pdf') return { icon: FileText, color: '#f87171', label: 'PDF' };
  if (mime.includes('wordprocessing')) return { icon: FileText, color: '#60a5fa', label: 'DOCX' };
  if (mime.includes('spreadsheet')) return { icon: FileSpreadsheet, color: '#4ade80', label: 'XLSX' };
  if (mime.includes('presentation')) return { icon: Presentation, color: '#fb923c', label: 'PPTX' };
  return { icon: Paperclip, color: 'currentColor', label: 'Berkas' };
}

export function Discussion({ report, messages: state, onPropose, onFlag, signInHref }: {
  report: ReportDetail; messages: ReturnType<typeof useMessages>;
  onPropose(message: Message): void; onFlag(message: Message): void; signInHref: string;
}) {
  const { messages, hasMore, error, older, merge } = state;
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Message>();
  const [pending, setPending] = useState<Pending>();
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stick = useRef(true);
  const dragDepth = useRef(0);
  const canChat = report.viewer.canChat;

  const media = useMemo(() => (messages ?? []).flatMap(m => m.attachment && !m.hidden && isMedia(m.attachment) ? [m.attachment as MediaFile] : []), [messages]);

  useEffect(() => {
    const element = list.current;
    if (element && stick.current) element.scrollTop = element.scrollHeight;
  }, [messages]);
  // Grow the composer with its content (up to the CSS max height) instead of a fixed, manually resized box.
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = element.scrollHeight + 2 + 'px';
  }, [body]);
  useEffect(() => () => { if (pending?.preview) URL.revokeObjectURL(pending.preview); }, [pending?.preview]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    if (sending || pending?.status === 'uploading' || (!body.trim() && !pending)) return;
    setSending(true);
    try {
      const message = await api<Message>(`/reports/${report.code}/messages`, { body: { body: body.trim(), replyToId: replyTo?.id ?? null, attachmentId: pending?.id ?? null, clientKey: crypto.randomUUID() } });
      stick.current = true;
      merge([message], 'append');
      setBody(''); setReplyTo(undefined); setPending(undefined);
      input.current?.focus();
    } catch (cause) { sileo.error({ title: 'Pesan belum terkirim', description: errorMessage(cause) }); }
    finally { setSending(false); }
  }
  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Like WhatsApp Web: Enter sends, Shift+Enter adds a line. On touch keyboards Enter stays a new line.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!event.ctrlKey && !event.metaKey && window.matchMedia('(pointer: coarse)').matches) return;
    event.preventDefault();
    void send();
  }

  async function attach(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (files.length > 1) sileo.info({ title: 'Satu lampiran per pesan', description: 'Berkas pertama dilampirkan. Kirim berkas lain di pesan berikutnya.' });
    if (!accepted.includes(file.type)) { sileo.error({ title: 'Jenis berkas belum didukung', description: 'Gunakan gambar, video MP4/WEBM/MOV, PDF, atau dokumen Word, Excel, PowerPoint.' }); return; }
    if (file.size > (file.type.startsWith('video/') ? videoLimit : fileLimit)) { sileo.error({ title: 'Berkas terlalu besar', description: 'Maksimal 8 MB, atau 20 MB untuk video.' }); return; }
    const key = crypto.randomUUID();
    const preview = isMedia({ id: '', name: file.name, mime: file.type, size: file.size }) ? URL.createObjectURL(file) : undefined;
    setPending({ key, file, preview, status: 'uploading' });
    input.current?.focus();
    try {
      const result = await uploadFile(file, 'CHAT');
      if (result.status !== 'CLEAN') throw new Error(result.note ?? 'Berkas ditolak pemeriksaan keamanan.');
      setPending(current => current?.key === key ? { ...current, status: 'ready', id: result.id } : current);
    } catch (cause) {
      setPending(current => current?.key === key ? undefined : current);
      sileo.error({ title: 'Lampiran gagal', description: cause instanceof ApiError ? errorMessage(cause) : cause instanceof Error ? cause.message : errorMessage(cause) });
    }
  }

  const dragHandlers = canChat ? {
    onDragEnter: (event: DragEvent) => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); dragDepth.current++; setDragging(true); },
    onDragOver: (event: DragEvent) => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; },
    onDragLeave: () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); dragDepth.current = 0; setDragging(false); void attach(Array.from(event.dataTransfer.files)); },
  } : {};
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files);
    if (files.length) { event.preventDefault(); void attach(files); }
  }

  let lastDay = '';
  return (
    <div className="st-card relative flex h-[min(74dvh,720px)] min-h-[460px] flex-col overflow-hidden" {...dragHandlers}>
      <div ref={list} className="flex-1 overflow-y-auto px-3 py-4 sm:px-5" onScroll={event => {
        const el = event.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}>
        {hasMore && <div className="pb-2 text-center"><Button size="sm" variant="ghost" onClick={() => void older()}>Muat pesan sebelumnya</Button></div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!messages && !error && <p role="status" className="p-4 text-center text-sm text-muted-foreground">Memuat diskusi…</p>}
        {messages && !messages.length && <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
          <div><p className="font-medium text-foreground">Belum ada diskusi</p><p className="mt-1">Punya pengalaman serupa atau petunjuk baru? Mulai percakapan di sini.</p>
            {canChat && <p className="mt-3 text-xs">Seret gambar, video, atau dokumen ke sini untuk melampirkannya.</p>}</div>
        </div>}
        {messages?.map((message, at) => {
          const previous = messages[at - 1];
          const label = dayKey(message.createdAt);
          const newDay = label !== lastDay;
          lastDay = label;
          // Consecutive messages from one person within five minutes read as one group, like chat apps.
          const grouped = !newDay && previous && previous.author.publicId === message.author.publicId
            && new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < 5 * 60000;
          return <div key={message.id}>
            {newDay && <div className="my-3 flex justify-center"><span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{dayLabel(message.createdAt)}</span></div>}
            <Bubble message={message} report={report} grouped={!!grouped}
              onOpen={file => setViewing(media.findIndex(m => m.id === file.id))}
              onReply={() => { setReplyTo(message); input.current?.focus(); }} onPropose={() => onPropose(message)} onFlag={() => onFlag(message)} />
          </div>;
        })}
      </div>
      <Lightbox files={media} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />

      {dragging && <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-primary bg-background/85 backdrop-blur-sm">
        <div className="text-center"><Upload className="mx-auto size-8 text-primary" /><p className="mt-2 font-semibold">Lepaskan untuk melampirkan</p>
          <p className="text-sm text-muted-foreground">Gambar, video (maks. 20 MB), PDF, Word, Excel, atau PowerPoint</p></div>
      </div>}

      {canChat ? (
        <form onSubmit={send} className="border-t bg-background/40 p-3">
          {replyTo && <div className="mb-2 flex items-center justify-between gap-2 rounded-md border-l-2 border-primary bg-muted px-2 py-1.5 text-xs">
            <span className="truncate">Membalas <strong>@{replyTo.author.alias}</strong>: {replyTo.body || replyTo.attachment?.name}</span>
            <button type="button" onClick={() => setReplyTo(undefined)} aria-label="Batal membalas"><X className="size-4" /></button></div>}
          {pending && <PendingCard pending={pending} onRemove={() => setPending(undefined)} />}
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => picker.current?.click()} disabled={pending?.status === 'uploading'} title="Lampirkan gambar, video, atau dokumen"
              className="grid size-11 shrink-0 place-items-center rounded-lg border text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50">
              <Paperclip className="size-4" /><span className="sr-only">Lampirkan berkas</span>
            </button>
            <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" accept={chatAccept}
              onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void attach(files); }} />
            <EmojiPicker input={input} onChange={setBody} />
            <label htmlFor="pesan" className="sr-only">Tulis pesan</label>
            <textarea id="pesan" ref={input} rows={1} maxLength={4000} value={body} onChange={event => setBody(event.target.value)} onKeyDown={keys} onPaste={paste}
              placeholder="Tulis pesan…" className="st-input min-h-11 max-h-40 flex-1 resize-none overflow-y-auto py-2.5 leading-snug" />
            <Button type="submit" size="icon-lg" disabled={sending || pending?.status === 'uploading' || (!body.trim() && !pending)} aria-label="Kirim pesan"><Send /></Button>
          </div>
          <p className="mt-1.5 text-[0.7rem] text-muted-foreground">Enter untuk kirim, Shift+Enter untuk baris baru. Jangan bagikan data pribadi orang lain; kamu tampil sebagai @persona.</p>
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

function PendingCard({ pending, onRemove }: { pending: Pending; onRemove(): void }) {
  const { file, preview, status } = pending;
  const doc = docMeta(file.type);
  return (
    <div className="mb-2 flex items-center gap-3 rounded-lg border bg-muted/50 p-2">
      <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-md bg-background">
        {preview && file.type.startsWith('image/')
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          ? <img src={preview} alt="" className="size-full object-cover" />
          : preview ? <video src={preview} muted preload="metadata" className="size-full object-cover" />
            : <doc.icon className="size-6" style={{ color: doc.color }} />}
        {status === 'uploading' && <span className="absolute inset-0 grid place-items-center bg-black/50"><Loader2 className="size-5 animate-spin text-white motion-reduce:animate-none" /></span>}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium">{file.name}</p>
        <p className="text-xs text-muted-foreground">{fileSize(file.size)} · {status === 'uploading' ? 'Mengunggah dan memeriksa keamanan…' : 'Siap dikirim'}</p>
      </div>
      <button type="button" onClick={onRemove} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground" aria-label="Hapus lampiran"><X className="size-4" /></button>
    </div>
  );
}

function Bubble({ message, report, grouped, onOpen, onReply, onPropose, onFlag }: {
  message: Message; report: ReportDetail; grouped: boolean; onOpen(file: MediaFile): void; onReply(): void; onPropose(): void; onFlag(): void;
}) {
  const mine = message.mine;
  const file = message.attachment;
  const reporter = message.author.publicId === report.author.publicId;
  return (
    <article id={'pesan-' + message.id} className={cn('group flex gap-2.5', mine && 'flex-row-reverse', grouped ? 'mt-0.5' : 'mt-3')}>
      <div className="w-8 shrink-0">{!grouped && !mine && <Avatar persona={message.author} size={32} />}</div>
      <div className={cn('flex min-w-0 max-w-[min(80%,560px)] flex-col', mine ? 'items-end' : 'items-start')}>
        {!grouped && !mine && <p className="mb-1 flex flex-wrap items-baseline gap-x-2 px-1 text-xs"><PersonaName persona={message.author} />
          {reporter && <span className="st-chip !min-h-4 !px-1.5 !text-[0.6rem]" data-tone="primary">Pelapor</span>}</p>}
        <div className={cn('max-w-full overflow-hidden rounded-2xl border text-[0.93rem] leading-relaxed shadow-sm',
          mine ? 'rounded-tr-md border-primary/30 bg-accent' : 'rounded-tl-md bg-card', grouped && (mine ? 'rounded-tr-2xl' : 'rounded-tl-2xl'))}>
          {message.replyTo && <a href={'#pesan-' + message.replyTo.id} className="m-1.5 mb-0 block truncate rounded-lg border-l-2 border-primary bg-background/50 px-2 py-1 text-xs text-muted-foreground">
            <span className="font-semibold text-primary">@{message.replyTo.alias}</span> {message.replyTo.hidden ? 'pesan disembunyikan' : message.replyTo.excerpt}</a>}
          {message.hidden && !message.body ? <p className="px-3 py-2 text-sm italic text-muted-foreground">Pesan disembunyikan moderator{message.hiddenReason ? ': ' + message.hiddenReason : ''}.</p> : <>
            {file && <Attachment file={file} onOpen={onOpen} />}
            {message.body && <p className="whitespace-pre-wrap break-words px-3 pt-2">{message.body}</p>}
          </>}
          <p className={cn('px-3 pb-1.5 text-right text-[0.68rem] text-muted-foreground', !message.body && file && isMedia(file) ? 'pt-1' : '')}>{clock.format(new Date(message.createdAt))}</p>
        </div>
        {!message.hidden && report.viewer.signedIn && <div className="mt-0.5 flex flex-wrap gap-1 opacity-80 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          {report.viewer.canChat && <Button size="xs" variant="ghost" onClick={onReply}><CornerUpLeft /> Balas</Button>}
          {report.viewer.canPropose && <Button size="xs" variant="ghost" onClick={onPropose}><GitBranchPlus /> Jadikan informasi</Button>}
          {!mine && <Button size="xs" variant="ghost" onClick={onFlag}><Flag /> Laporkan</Button>}
        </div>}
      </div>
    </article>
  );
}

function Attachment({ file, onOpen }: { file: MediaFile; onOpen(file: MediaFile): void }) {
  if (file.mime.startsWith('image/')) return (
    <button type="button" onClick={() => onOpen(file)} className="block w-full cursor-zoom-in p-1" aria-label={'Perbesar ' + file.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- authenticated, permission-checked thumbnail */}
      <img src={fileUrl(file.id, { thumb: true })} alt={file.name} loading="lazy" decoding="async" className="max-h-72 min-w-40 rounded-xl object-cover" />
    </button>
  );
  if (file.mime.startsWith('video/')) return (
    <button type="button" onClick={() => onOpen(file)} className="relative block p-1" aria-label={'Putar video ' + file.name}>
      <video src={fileUrl(file.id) + '#t=0.5'} preload="metadata" muted playsInline className="max-h-72 min-w-48 rounded-xl bg-black object-cover" />
      <span className="absolute inset-1 grid place-items-center rounded-xl bg-black/25"><span className="grid size-12 place-items-center rounded-full bg-black/60 text-white"><Play className="ml-0.5 size-6 fill-current" /></span></span>
      <span className="absolute bottom-2.5 left-2.5 rounded bg-black/60 px-1.5 text-[0.68rem] text-white">{fileSize(file.size)}</span>
    </button>
  );
  const doc = docMeta(file.mime);
  return (
    <a href={fileUrl(file.id, { download: true })} className="m-1 flex min-w-60 items-center gap-3 rounded-xl border bg-background/50 p-2.5 hover:border-primary/60" aria-label={'Unduh ' + file.name}>
      <span className="relative grid size-11 shrink-0 place-items-center rounded-lg bg-muted"><doc.icon className="size-5" style={{ color: doc.color }} />
        <span className="absolute -bottom-1 rounded bg-card px-1 text-[0.55rem] font-bold" style={{ color: doc.color }}>{doc.label}</span></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{file.name}</span><span className="text-xs text-muted-foreground">{fileSize(file.size)}</span></span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full border text-muted-foreground"><Download className="size-4" /></span>
    </a>
  );
}
