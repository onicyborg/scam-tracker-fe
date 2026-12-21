'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { io } from 'socket.io-client';
import { CalendarDays, ExternalLink, FileDown, FileText, Flag, Globe, Image as ImageIcon, MapPin, MessageSquareWarning, MessagesSquare, Network, ShieldCheck, Undo2, Wallet, ZoomIn } from 'lucide-react';
import { sileo } from 'sileo';
import { Avatar, PersonaName } from '@/components/app/avatar';
import { EmptyState } from '@/components/app/report-card';
import { CorrectionDialog } from '@/components/checker/public-sources';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Lightbox } from '@/components/ui/lightbox';
import { api, errorMessage, fileUrl } from '@/lib/api';
import { fileSize, formatDate, formatMonth, rupiah, sourceText } from '@/lib/format';
import type { IntelItem, Message, ReportDetail } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AddInfoDialog } from './add-info';
import { useMessages } from './use-messages';
import { kindLabel, kindMeta, SOURCE_ROOT_LABEL } from './kinds';
import { SlideIndicator } from '@/components/motion/slide-indicator';

type Tab = 'ringkasan' | 'canvas' | 'diskusi';

// The canvas (React Flow) and the chat are the heavy parts of this page; load each only when its tab opens.
const panel = () => <div className="h-[min(68dvh,640px)] min-h-[420px] animate-pulse rounded-xl border bg-muted/40 motion-reduce:animate-none" />;
const IntelCanvas = dynamic(() => import('./canvas').then(m => m.IntelCanvas), { ssr: false, loading: panel });
const Discussion = dynamic(() => import('./discussion').then(m => m.Discussion), { ssr: false, loading: panel });
type FlagTarget = { type: 'REPORT' | 'MESSAGE' | 'INTEL'; id: string; label: string };

export function ReportRoom({ code, viewerId }: { code: string; viewerId?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = (['canvas', 'diskusi'].includes(params.get('tab') ?? '') ? params.get('tab') : 'ringkasan') as Tab;
  const [report, setReport] = useState<ReportDetail>();
  const [error, setError] = useState<unknown>();
  const [chatOpened, setChatOpened] = useState(tab === 'diskusi');
  if (tab === 'diskusi' && !chatOpened) setChatOpened(true);
  const messages = useMessages(code, chatOpened);
  const [adding, setAdding] = useState<{ parentId?: string; source?: { messageId: string; text: string; attachmentId?: string | null } }>();
  const [flag, setFlag] = useState<FlagTarget>();
  const [withdrawing, setWithdrawing] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [gate, setGate] = useState(false);

  const load = useCallback(async () => {
    try { setReport(await api<ReportDetail>('/reports/' + code)); setError(undefined); } catch (cause) { setError(cause); }
  }, [code]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; state is set after the request resolves.
  useEffect(() => { void load(); }, [load]);

  // A public-source room lives under /sumber and a report under /laporan; links from notifications use /laporan.
  const isSource = report?.kind === 'PUBLIC_SOURCE';
  const base = isSource ? '/sumber/' : '/laporan/';
  useEffect(() => {
    if (report && !pathname.startsWith(base)) router.replace(base + report.code + window.location.search);
  }, [report, pathname, base, router]);

  const { fresh } = messages;
  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'], reconnectionDelayMax: 8000 });
    socket.on('connect', () => socket.emit('join', code));
    socket.on('changed', ({ scope }: { scope: string }) => {
      if (scope === 'messages') void fresh();
      else { void load(); if (scope === 'report') void fresh(); }
    });
    return () => { socket.emit('leave', code); socket.disconnect(); };
  }, [code, fresh, load]);

  // Tabs only change the query string: use the History API so Next does not refetch the server page on every switch.
  const setTab = (next: Tab) => window.history.replaceState(null, '', pathname + (next === 'ringkasan' ? '' : '?tab=' + next));
  const signInHref = '/masuk';

  if (error) return <EmptyState icon={FileText} title={pathname.startsWith('/sumber/') ? 'Info tidak tersedia' : 'Laporan tidak tersedia'}
    action={<Button asChild variant="outline"><Link href={pathname.startsWith('/sumber/') ? '/cek' : '/laporan'}>{pathname.startsWith('/sumber/') ? 'Kembali ke cek' : 'Kembali ke daftar'}</Link></Button>}>{roomError(error, pathname.startsWith('/sumber/'))}</EmptyState>;
  if (!report) return <div className="space-y-4"><div className="h-32 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" /><div className="h-96 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" /></div>;

  function propose(parentId?: string, source?: Message) {
    if (!report?.viewer.canPropose) { setGate(true); return; }
    setAdding({ parentId, source: source && { messageId: source.id, text: source.body, attachmentId: source.attachment?.id } });
  }
  const proposals = report.intel.filter(item => item.status === 'PROPOSED' && !item.hidden).length;
  const tabs: { id: Tab; label: string; icon: typeof Network; count?: number }[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: FileText },
    { id: 'canvas', label: 'Canvas Intelligence', icon: Network, count: report.intel.length - 1 },
    { id: 'diskusi', label: 'Diskusi', icon: MessagesSquare, count: messages.messages?.length ?? report.counts.messages },
  ];

  return (
    <div className="space-y-5">
      {isSource ? <SourceHeader report={report} onExportGate={() => setGate(true)} onCorrect={() => setCorrecting(true)} /> : <header className="st-card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-md bg-accent px-2 py-1 font-mono font-semibold text-primary">{report.code}</span>
          <span>{report.categoryLabel}</span><span>·</span><span>Tayang {formatDate(report.createdAt)}</span>
          {report.status !== 'PUBLISHED' && <span className="st-chip" data-tone="danger">{report.status === 'HIDDEN' ? 'Disembunyikan moderator' : 'Ditarik pelapor'}</span>}
        </div>
        <h1 className="relative mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{report.title}</h1>
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-sm"><Avatar persona={report.author} size={32} />
            <span>Dilaporkan oleh <PersonaName persona={report.author} /><span className="block text-xs text-muted-foreground">Identitas pelapor terverifikasi, tidak ditampilkan</span></span></span>
          <div className="flex flex-wrap gap-2">
            <ExportButton report={report} onGate={() => setGate(true)} />
            {report.viewer.signedIn && !report.viewer.isAuthor && <Button variant="outline" onClick={() => setFlag({ type: 'REPORT', id: report.id, label: report.title })}><Flag className="size-4" /> Laporkan / sanggah</Button>}
            {report.viewer.isAuthor && report.status === 'PUBLISHED' && <Button variant="ghost" onClick={() => setWithdrawing(true)}><Undo2 className="size-4" /> Tarik laporan</Button>}
          </div>
        </div>
        {report.hiddenReason && <p className="relative mt-3 rounded-lg bg-danger-surface p-3 text-sm">Alasan moderator: {report.hiddenReason}</p>}
      </header>}

      <div className="st-tabs" role="tablist" aria-label={isSource ? 'Bagian info sumber publik' : 'Bagian laporan'}>
        <SlideIndicator />
        {tabs.map(({ id, label, icon: Icon, count }) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
          <Icon className="size-4" />{label}{count !== undefined && <span className="rounded-full bg-background/60 px-1.5 text-xs tabular-nums">{count}</span>}
          {id === 'canvas' && proposals > 0 && <span className="size-2 rounded-full bg-warning" aria-label={proposals + ' usulan'} />}
        </button>)}
      </div>

      {tab === 'ringkasan' && (isSource ? <SourceSummary report={report} onOpen={setTab} /> : <Summary report={report} onOpen={setTab} />)}
      {tab === 'canvas' && <IntelCanvas report={report} viewerId={viewerId} onChanged={() => void load()} onAdd={parentId => propose(parentId)}
        onFlag={(item: IntelItem) => setFlag({ type: 'INTEL', id: item.id, label: kindLabel(item.kind, isSource ? SOURCE_ROOT_LABEL : undefined) + ': ' + item.label })} />}
      {tab === 'diskusi' && <Discussion report={report} messages={messages} signInHref={signInHref} onPropose={message => propose(undefined, message)}
        onFlag={message => setFlag({ type: 'MESSAGE', id: message.id, label: message.body.slice(0, 80) || 'Lampiran' })} />}

      {adding && <AddInfoDialog open onOpenChange={open => { if (!open) setAdding(undefined); }} code={report.code} items={report.intel}
        parentId={adding.parentId} source={adding.source} accountable={isSource} onAdded={() => { void load(); if (tab !== 'canvas') setTab('canvas'); }} />}
      <FlagDialog target={flag} onClose={() => setFlag(undefined)} />
      {report.publicSource && <CorrectionDialog item={correcting ? { id: report.publicSource.caseId } : undefined} onClose={() => setCorrecting(false)} />}
      <WithdrawDialog open={withdrawing} code={report.code} onClose={() => setWithdrawing(false)} onDone={() => router.push('/laporan-saya')} />
      <Dialog open={gate} onOpenChange={setGate} title="Butuh verifikasi penuh" description="Agar setiap informasi bisa dipertanggungjawabkan.">
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">Menambah informasi ke canvas dan mengunduh dokumen PDF hanya untuk akun dengan email, WhatsApp, dan data diri yang terverifikasi. Data dirimu tetap privat; publik hanya melihat persona.</p>
          <Button asChild className="w-full"><Link href={report.viewer.signedIn ? '/akun' : '/masuk'}><ShieldCheck className="size-4" /> {report.viewer.signedIn ? 'Lengkapi verifikasi' : 'Masuk atau daftar'}</Link></Button>
        </div>
      </Dialog>
    </div>
  );
}

function Summary({ report, onOpen }: { report: ReportDetail; onOpen(tab: Tab): void }) {
  const targets = report.intel.filter(item => item.relation === 'Tujuan pembayaran atau kontak pelaku');
  const images = report.evidence.filter(file => file.mime.startsWith('image/'));
  const [viewing, setViewing] = useState<number | null>(null);
  const facts = [
    report.incidentDate && { icon: CalendarDays, label: 'Tanggal kejadian', value: formatDate(report.incidentDate) },
    report.lossAmount !== null && { icon: Wallet, label: 'Perkiraan kerugian', value: rupiah(report.lossAmount) },
    report.district && { icon: MapPin, label: 'Lokasi', value: report.district.name },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string }[];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        {facts.length > 0 && <dl className="grid gap-3 sm:grid-cols-3">{facts.map(({ icon: Icon, label, value }) => <div key={label} className="st-card p-4">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5" />{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>}
        <section className="st-card p-5">
          <h2 className="font-semibold">Kronologi</h2>
          <p className="mt-3 whitespace-pre-wrap leading-relaxed text-[0.95rem]">{report.story}</p>
        </section>
        <section className="st-card p-5">
          <h2 className="font-semibold">Bukti ({report.evidence.length})</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {report.evidence.map(file => <li key={file.id} className="overflow-hidden rounded-lg border bg-background/40">
              {file.mime.startsWith('image/') ? <button type="button" onClick={() => setViewing(images.indexOf(file))} className="group relative block w-full cursor-zoom-in" aria-label={'Perbesar ' + file.name}>
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated, permission-checked thumbnail */}
                <img src={fileUrl(file.id, { thumb: true })} alt={file.name} className="aspect-[4/3] w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none" loading="lazy" decoding="async" />
                <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition-opacity group-hover:bg-black/30 group-hover:opacity-100 group-focus-visible:opacity-100"><ZoomIn className="size-6" /></span>
              </button>
                : <a href={fileUrl(file.id, { download: true })} className="grid aspect-[4/3] place-items-center text-muted-foreground hover:text-foreground" aria-label={'Unduh ' + file.name}><FileText className="size-10" /></a>}
              <p className="flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground"><ImageIcon className="size-3.5 shrink-0" /><span className="min-w-0 truncate">{file.name}</span><span className="shrink-0">· {fileSize(file.size)}</span></p>
            </li>)}
          </ul>
          <Lightbox files={images} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
        </section>
      </div>
      <aside className="space-y-5">
        <section className="st-card p-5">
          <h2 className="font-semibold">Tujuan pembayaran & kontak pelaku</h2>
          <ul className="mt-3 space-y-2">{targets.map(item => {
            const meta = kindMeta[item.kind];
            return <li key={item.id} className="flex items-center gap-3 rounded-lg border bg-background/40 p-3">
              <meta.icon className="size-5 shrink-0" style={{ color: meta.color }} />
              <span className="min-w-0"><span className="block text-xs text-muted-foreground">{kindLabel(item.kind)}{item.providerLabel ? ' · ' + item.providerLabel : ''}</span>
                <span className="block truncate font-mono font-semibold">{item.label}</span></span>
            </li>;
          })}</ul>
          {!report.viewer.signedIn && <p className="mt-3 text-xs text-muted-foreground">Sebagian nomor disamarkan. Masuk untuk melihat nomor lengkap.</p>}
        </section>
        <section className="st-card overflow-hidden">
          <button type="button" onClick={() => onOpen('canvas')} className="block w-full p-5 text-left hover:bg-muted/40">
            <h2 className="flex items-center gap-2 font-semibold"><Network className="size-4 text-primary" /> Canvas Intelligence</h2>
            <p className="mt-1 text-sm text-muted-foreground">{report.intel.length - 1} informasi terhubung{report.counts.proposals ? ', ' + report.counts.proposals + ' usulan menunggu' : ''}. Lihat peta petunjuk tentang pelaku.</p>
          </button>
          <button type="button" onClick={() => onOpen('diskusi')} className="block w-full border-t p-5 text-left hover:bg-muted/40">
            <h2 className="flex items-center gap-2 font-semibold"><MessagesSquare className="size-4 text-primary" /> Diskusi</h2>
            <p className="mt-1 text-sm text-muted-foreground">{report.counts.messages} pesan. Bagikan pengalaman serupa atau petunjuk baru.</p>
          </button>
        </section>
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">Laporan ini berasal dari pengguna dan belum diverifikasi aparat. Pelapor menyetujui syarat dan kebijakan privasi versi {report.agreementVersion}. Pihak yang merasa dirugikan dapat mengajukan sanggahan.</p>
      </aside>
    </div>
  );
}

/** Header of a public-source room: who recorded it and where it came from, never a reporter. */
function SourceHeader({ report, onExportGate, onCorrect }: { report: ReportDetail; onExportGate(): void; onCorrect(): void }) {
  const source = report.publicSource;
  return (
    <header className="st-card relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-warning/10 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-md bg-accent px-2 py-1 font-mono font-semibold text-primary">{report.code}</span>
        <span className="st-chip" data-tone="warning"><Globe className="size-3.5" aria-hidden="true" /> Info dari sumber publik</span>
        {source && <span>Unggahan di {sourceText(source)} · {formatMonth(source.postedMonth)}</span>}
        {report.status !== 'PUBLISHED' && <span className="st-chip" data-tone="danger">Disembunyikan</span>}
      </div>
      <h1 className="relative mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{report.title}</h1>
      <p className="relative mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Tim ScamTracker mencatat ini dari unggahan publik yang disertai bukti. Ini bukan laporan langsung dari korban di ScamTracker dan bukan putusan.
        Tambahan informasi di canvas dan diskusi menjadi tanggung jawab pengguna yang menuliskannya.
      </p>
      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        <ExportButton report={report} onGate={onExportGate} />
        {report.viewer.signedIn && report.status === 'PUBLISHED' && !report.publicSource?.sourceUrl && <Button variant="outline" onClick={onCorrect}><MessageSquareWarning className="size-4" /> Ajukan koreksi</Button>}
        {source?.sourceUrl && <Button asChild variant="ghost"><a href={source.sourceUrl} target="_blank" rel="noopener noreferrer nofollow"><ExternalLink className="size-4" /> Unggahan sumber</a></Button>}
      </div>
      {report.hiddenReason && <p className="relative mt-3 rounded-lg bg-danger-surface p-3 text-sm">Alasan disembunyikan: {report.hiddenReason}</p>}
    </header>
  );
}

function SourceSummary({ report, onOpen }: { report: ReportDetail; onOpen(tab: Tab): void }) {
  const root = report.intel.find(item => item.kind === 'REPORT');
  const targets = report.intel.filter(item => item.parentId === root?.id && item.author.publicId === report.author.publicId && !item.hidden);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <section className="st-card p-5">
          <h2 className="font-semibold">Modus</h2>
          <p className="mt-3 leading-relaxed text-[0.95rem]">{report.title}</p>
        </section>
        <section className="st-card p-5">
          <h2 className="font-semibold">Bukti dari unggahan</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Tangkapan layar unggahan disimpan tim ScamTracker dan tidak ditampilkan di halaman ini karena bisa memuat data korban.
            Tautan dan bukti ikut disertakan di dokumen PDF untuk pengguna terverifikasi, misalnya sebagai lampiran laporan ke pihak berwajib.
          </p>
        </section>
      </div>
      <aside className="space-y-5">
        <section className="st-card p-5">
          <h2 className="font-semibold">Nomor yang disebut di unggahan</h2>
          <ul className="mt-3 space-y-2">{targets.map(item => {
            const meta = kindMeta[item.kind];
            return <li key={item.id} className="flex items-center gap-3 rounded-lg border bg-background/40 p-3">
              <meta.icon className="size-5 shrink-0" style={{ color: meta.color }} />
              <span className="min-w-0"><span className="block text-xs text-muted-foreground">{kindLabel(item.kind)}{item.providerLabel ? ' · ' + item.providerLabel : ''}</span>
                <span className="block truncate font-mono font-semibold">{item.label}</span></span>
            </li>;
          })}</ul>
          {!report.viewer.signedIn && <p className="mt-3 text-xs text-muted-foreground">Sebagian nomor disamarkan. Masuk untuk melihat nomor lengkap.</p>}
        </section>
        <section className="st-card overflow-hidden">
          <button type="button" onClick={() => onOpen('canvas')} className="block w-full p-5 text-left hover:bg-muted/40">
            <h2 className="flex items-center gap-2 font-semibold"><Network className="size-4 text-primary" /> Canvas Intelligence</h2>
            <p className="mt-1 text-sm text-muted-foreground">{report.intel.length - 1} informasi terhubung. Pengguna terverifikasi bisa menambah petunjuk yang bisa dipertanggungjawabkan.</p>
          </button>
          <button type="button" onClick={() => onOpen('diskusi')} className="block w-full border-t p-5 text-left hover:bg-muted/40">
            <h2 className="flex items-center gap-2 font-semibold"><MessagesSquare className="size-4 text-primary" /> Diskusi</h2>
            <p className="mt-1 text-sm text-muted-foreground">{report.counts.messages} pesan. Bagikan pengalaman serupa atau petunjuk baru.</p>
          </button>
        </section>
      </aside>
    </div>
  );
}

function ExportButton({ report, onGate }: { report: ReportDetail; onGate(): void }) {
  const [state, setState] = useState<'idle' | 'working'>('idle');
  async function run() {
    if (!report.viewer.canExport) { onGate(); return; }
    setState('working');
    try {
      const job = await api<{ id: string; status: string }>(`/reports/${report.code}/exports`, { method: 'POST' });
      let status = job.status;
      for (let i = 0; i < 40 && status === 'PENDING'; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        status = (await api<{ status: string }>('/exports/' + job.id)).status;
      }
      if (status !== 'READY') throw new Error('Dokumen belum siap. Kami akan memberi notifikasi saat selesai.');
      const link = document.createElement('a');
      link.href = '/api/v1/exports/' + job.id + '/file';
      link.click();
      sileo.success({ title: 'Dokumen PDF diunduh', description: 'Bawa dokumen ini beserta bukti asli saat melapor ke pihak berwajib.' });
    } catch (cause) {
      sileo.info({ title: 'Ekspor belum selesai', description: cause instanceof Error && !('status' in cause) ? cause.message : errorMessage(cause) });
    } finally { setState('idle'); }
  }
  return <Button variant="outline" disabled={state === 'working'} onClick={() => void run()}><FileDown className="size-4" /> {state === 'working' ? 'Menyusun PDF…' : 'Ekspor PDF'}</Button>;
}

function FlagDialog({ target, onClose }: { target?: FlagTarget; onClose(): void }) {
  const [kind, setKind] = useState<'ABUSE' | 'DISPUTE'>('ABUSE');
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [lastTarget, setLastTarget] = useState(target);
  if (lastTarget !== target) { setLastTarget(target); setKind('ABUSE'); setReason(''); setError(''); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target) return;
    setPending(true); setError('');
    try {
      await api('/flags', { body: { kind, targetType: target.type, targetId: target.id, reason } });
      sileo.success({ title: 'Terima kasih, laporanmu diterima', description: 'Moderator akan meninjau dan memberi kabar lewat notifikasi.' });
      onClose();
    } catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  return (
    <Dialog open={!!target} onOpenChange={open => { if (!open) onClose(); }} title="Laporkan ke moderator" description={target ? '“' + target.label.slice(0, 90) + '”' : undefined}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset className="grid gap-2">
          <legend className="st-label mb-1">Jenis laporan</legend>
          {([['ABUSE', 'Konten bermasalah', 'Data pribadi orang lain, ujaran kebencian, spam, atau informasi menyesatkan.'],
            ['DISPUTE', 'Sanggahan', 'Saya pihak yang disebut dan informasi ini keliru. Sertakan penjelasan yang bisa diperiksa.']] as const).map(([value, title, hint]) =>
            <label key={value} className={cn('flex cursor-pointer gap-3 rounded-lg border p-3', kind === value && 'border-primary bg-accent/40')}>
              <input type="radio" name="flag-kind" checked={kind === value} onChange={() => setKind(value)} className="mt-1" />
              <span><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{hint}</span></span>
            </label>)}
        </fieldset>
        <div className="st-field">
          <label htmlFor="flag-reason">Jelaskan alasannya</label>
          <textarea id="flag-reason" className="st-textarea" required minLength={10} maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} />
        </div>
        {error && <p role="alert" className="st-error">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Batal</Button><Button type="submit" disabled={pending}>Kirim ke moderator</Button></div>
      </form>
    </Dialog>
  );
}

function WithdrawDialog({ open, code, onClose, onDone }: { open: boolean; code: string; onClose(): void; onDone(): void }) {
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true); setError('');
    try { await api(`/reports/${code}/withdraw`, { body: { reason } }); sileo.success({ title: 'Laporan ditarik dari publik' }); onDone(); }
    catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }} title="Tarik laporan?" description="Laporan, canvas, dan diskusinya tidak lagi tampil untuk publik. Tindakan ini tidak bisa dibatalkan sendiri.">
      <form onSubmit={submit} className="space-y-4">
        <div className="st-field"><label htmlFor="withdraw-reason">Alasan</label>
          <textarea id="withdraw-reason" className="st-textarea" required minLength={10} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} placeholder="Contoh: masalah sudah selesai dengan baik." /></div>
        {error && <p role="alert" className="st-error">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Batal</Button><Button type="submit" variant="destructive" disabled={pending}>Tarik laporan</Button></div>
      </form>
    </Dialog>
  );
}


/** The API speaks of reports; a public-source room says "info" instead. */
function roomError(error: unknown, source: boolean) {
  if (!source) return errorMessage(error);
  const code = (error as { code?: string } | null)?.code;
  if (code === 'REPORT_NOT_FOUND') return 'Info ini tidak ditemukan.';
  if (code === 'REPORT_HIDDEN') return 'Info ini sedang disembunyikan tim ScamTracker.';
  return errorMessage(error);
}
