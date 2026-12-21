'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Eye, EyeOff, FilePlus2, MessagesSquare, Paperclip, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { sileo } from 'sileo';
import { loadReference } from '@/components/app/checker';
import { qrImageTypes, readQrImage } from '@/components/checker/read-qr';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Lightbox, isMedia, type MediaFile } from '@/components/ui/lightbox';
import { Pagination, usePaging, type Paged } from '@/components/ui/pagination';
import { ApiError, api, errorMessage, fileUrl, uploadAccept, uploadFile, useApi } from '@/lib/api';
import { formatMonth, formatTime, relative, sourceText } from '@/lib/format';
import type { Persona, Reference } from '@/lib/types';

type Target = { type: 'BANK' | 'WALLET' | 'PHONE' | 'QRIS'; provider: string | null; providerLabel: string | null; identifier: string };
type CaseRow = { id: string; source: string; sourceLabel?: string; postedMonth: string; modus: string; status: 'ACTIVE' | 'HIDDEN'; reviewDue: boolean; targets: Target[]; openCorrections: number; createdAt: string };
type Correction = { id: string; reason: string; status: string; resolution: string | null; createdAt: string; reporter: Persona };
type CaseDetail = Omit<CaseRow, 'reviewDue' | 'openCorrections'> & {
  sourceUrl: string; note: string | null; hiddenReason: string | null; reviewAt: string; createdBy: Persona; roomCode?: string | null;
  evidence: { id: string; name: string; mime: string; size?: number }[]; corrections: Correction[];
};
type CorrectionRow = Correction & { case: { id: string; modus: string; status: string; postedMonth: string; targets: Target[] } };

const targetText = (t: Target) => (t.providerLabel ? t.providerLabel + ' ' : t.type === 'PHONE' ? 'HP ' : t.type === 'QRIS' ? 'QRIS ' : '') + t.identifier;

/** Super Admin only: scam warnings copied by hand from public posts (Facebook, X, Instagram, TikTok, Threads, other sites), each backed by evidence. */
export function PublicSourcesAdmin() {
  const [view, setView] = useState<'cases' | 'corrections'>('cases');
  return <div className="space-y-4">
    <p className="st-card p-4 text-sm leading-relaxed text-muted-foreground">
      Hanya masukkan unggahan yang disertai bukti jelas, misalnya bukti transfer yang memuat nomor tujuan. Yang tampil ke publik hanya nomornya, bulan unggahan,
      dan modus singkat. Di halaman, tautan, catatan, dan berkas bukti hanya bisa dibuka Super Admin; tautan dan berkas bukti ikut masuk dokumen PDF yang bisa diunduh pengguna terverifikasi. Jangan menulis nama korban atau memakai foto orang.
    </p>
    <div className="flex gap-2">
      <Button size="sm" variant={view === 'cases' ? 'default' : 'outline'} onClick={() => setView('cases')}>Daftar kasus</Button>
      <Button size="sm" variant={view === 'corrections' ? 'default' : 'outline'} onClick={() => setView('corrections')}>Permintaan koreksi</Button>
    </div>
    {view === 'cases' ? <Cases /> : <Corrections />}
  </div>;
}

function Cases() {
  const [status, setStatus] = useState('ACTIVE');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const paging = usePaging([status, q, kind].join('|'));
  const { data, error, reload } = useApi<Paged<CaseRow>>(`/admin/public-sources?status=${status}${q ? '&q=' + encodeURIComponent(q) : ''}${kind ? '&kind=' + kind : ''}&${paging.query}`);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string>();
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      {[['ACTIVE', 'Tayang'], ['REVIEW_DUE', 'Perlu ditinjau ulang'], ['HIDDEN', 'Disembunyikan']].map(([value, label]) =>
        <Button key={value} size="sm" variant={status === value ? 'secondary' : 'ghost'} onClick={() => setStatus(value)}>{label}</Button>)}
      <select aria-label="Filter jenis nomor" className="st-select !min-h-9 !h-9 !py-0 !w-40 ml-auto text-sm" value={kind} onChange={e => setKind(e.target.value)}>
        <option value="">Semua jenis</option><option value="BANK">Rekening bank</option><option value="WALLET">E-wallet</option><option value="PHONE">Nomor HP</option><option value="QRIS">QRIS</option>
      </select>
      <form className="relative" onSubmit={e => { e.preventDefault(); setQ(query.trim()); }}>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input aria-label="Cari nomor" className="st-input !h-9 !pl-9 w-52" placeholder="Cari nomor" inputMode="numeric" value={query} onChange={e => setQuery(e.target.value)} />
      </form>
      <Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4" /> Tambah kasus</Button>
    </div>
    <div id={paging.anchorId} className="scroll-mt-4" />
    {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
    {data && !data.items.length && <p className="st-card p-6 text-center text-sm text-muted-foreground">{q || kind ? 'Tidak ada kasus yang cocok dengan filter.' : 'Belum ada kasus pada status ini.'}</p>}
    <ul className="space-y-3">{data?.items.map(row => <li key={row.id}>
      <button type="button" onClick={() => setOpen(row.id)} className="st-card block w-full p-4 text-left transition-colors hover:border-primary/50 motion-reduce:transition-none">
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{sourceText(row).replace(/^./, c => c.toUpperCase())} · {formatMonth(row.postedMonth)}</span><span>· dicatat {relative(row.createdAt)}</span>
          {row.reviewDue && <span className="st-chip" data-tone="warning">Perlu ditinjau ulang</span>}
          {row.openCorrections > 0 && <span className="st-chip" data-tone="danger">{row.openCorrections} koreksi terbuka</span>}
        </span>
        <span className="mt-1 block font-semibold">{row.modus}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">{row.targets.map(t => <span key={t.type + t.identifier} className="st-chip font-mono">{targetText(t)}</span>)}</span>
      </button>
    </li>)}</ul>
    {data && <Pagination label="kasus" page={paging.page} pageSize={paging.pageSize} total={data.total} onPage={paging.setPage} onPageSize={paging.setPageSize} />}
    <AddCaseDialog open={adding} onClose={() => setAdding(false)} onDone={() => { setAdding(false); void reload(); }} />
    <CaseDialog id={open} onClose={() => setOpen(undefined)} onChanged={() => void reload()} />
  </div>;
}

type DraftTarget = { type: Target['type']; provider: string; value: string };
type Evidence = { key: string; name: string; id?: string; status: 'UPLOADING' | 'PENDING' | 'CLEAN' | 'REJECTED'; note?: string | null };

function AddCaseDialog({ open, onClose, onDone }: { open: boolean; onClose(): void; onDone(): void }) {
  const [reference, setReference] = useState<Reference>();
  const [targets, setTargets] = useState<DraftTarget[]>([{ type: 'BANK', provider: '', value: '' }]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  useEffect(() => { if (open) void loadReference().then(setReference).catch(() => undefined); }, [open]);

  function reset() { setTargets([{ type: 'BANK', provider: '', value: '' }]); setEvidence([]); setErrors({}); }
  const setTarget = (index: number, patch: Partial<DraftTarget>) => setTargets(list => list.map((t, i) => i === index ? { ...t, ...patch } : t));

  /** Reads the QR in a screenshot so the whole code is sent; a printed NMID can also be typed by hand. */
  async function scanQris(index: number, file: File) {
    try {
      const codes = await readQrImage(file);
      if (!codes.length) throw new Error('QR tidak ditemukan di gambar. Ketik NMID yang tertera (ID…).');
      setTarget(index, { value: codes[0] });
      setErrors(list => { const next = { ...list }; delete next[`targets.${index}.value`]; return next; });
    } catch (cause) {
      setErrors(list => ({ ...list, [`targets.${index}.value`]: errorMessage(cause) }));
    }
  }

  async function addFiles(files: FileList) {
    for (const file of Array.from(files).slice(0, 6 - evidence.length)) {
      const key = crypto.randomUUID();
      setEvidence(list => [...list, { key, name: file.name, status: 'UPLOADING' }]);
      try {
        const result = await uploadFile(file, 'SOURCE');
        setEvidence(list => list.map(e => e.key === key ? { ...e, id: result.id, status: result.status, note: result.note } : e));
      } catch (cause) {
        setEvidence(list => list.map(e => e.key === key ? { ...e, status: 'REJECTED', note: errorMessage(cause) } : e));
      }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const ready = evidence.filter(e => e.status === 'CLEAN' && e.id).map(e => e.id!);
    if (!ready.length) { setErrors({ evidenceIds: 'Lampirkan minimal satu bukti yang sudah lolos pemeriksaan.' }); return; }
    setPending(true); setErrors({});
    try {
      await api('/admin/public-sources', { body: {
        sourceUrl: form.get('sourceUrl'), postedOn: form.get('postedOn'), modus: form.get('modus'), note: form.get('note') || undefined,
        evidenceIds: ready, targets: targets.map(t => ({ type: t.type, ...(t.type === 'PHONE' || t.type === 'QRIS' ? {} : { provider: t.provider }), value: t.value.trim() })),
      } });
      sileo.success({ title: 'Kasus sumber publik ditambahkan' });
      reset(); onDone();
    } catch (cause) {
      if (cause instanceof ApiError && cause.body.fieldErrors) setErrors(cause.body.fieldErrors as Record<string, string>);
      else setErrors({ form: errorMessage(cause) });
    } finally { setPending(false); }
  }

  const providers = (type: Target['type']) => type === 'BANK' ? reference?.banks : type === 'WALLET' ? reference?.wallets : undefined;
  const fieldError = (key: string) => errors[key] ? <p className="st-error">{errors[key]}</p> : null;
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }} wide title="Tambah kasus dari sumber publik"
    description="Masukkan hanya unggahan dengan bukti yang jelas. Kasus langsung tayang di hasil cek sebagai info sumber publik.">
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="st-field"><label htmlFor="source-url">Tautan unggahan</label>
          <input id="source-url" name="sourceUrl" type="url" className="st-input" required pattern="https://.+" placeholder="https://x.com/…/status/… atau https://www.facebook.com/groups/…" />{fieldError('sourceUrl')}{fieldError('source')}</div>
        <div className="st-field"><label htmlFor="source-month">Bulan unggahan</label>
          <input id="source-month" name="postedOn" type="month" className="st-input" required max={new Date().toISOString().slice(0, 7)} />{fieldError('postedOn')}</div>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Platform terbaca otomatis dari tautan: Facebook, X, Instagram, TikTok, Threads, atau situs web lain.</p>
      <div className="st-field"><label htmlFor="source-modus">Modus singkat (tampil ke publik)</label>
        <input id="source-modus" name="modus" className="st-input" required minLength={3} maxLength={120} placeholder="Contoh: mengaku anggota TNI, minta transfer uang muka" />{fieldError('modus')}</div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Nomor tujuan, QRIS, atau kontak</legend>
        {targets.map((target, index) => <div key={index} className="grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <select aria-label="Jenis" className="st-select" value={target.type} onChange={e => setTarget(index, { type: e.target.value as Target['type'], provider: '' })}>
            <option value="BANK">Rekening bank</option><option value="WALLET">E-wallet</option><option value="PHONE">Nomor HP / WA</option><option value="QRIS">QRIS</option></select>
          {providers(target.type) ? <select aria-label="Penyedia" className="st-select" required value={target.provider} onChange={e => setTarget(index, { provider: e.target.value })}>
            <option value="">Pilih {target.type === 'BANK' ? 'bank' : 'e-wallet'}</option>
            {providers(target.type)!.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}</select>
            : target.type === 'QRIS' ? <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 text-sm hover:border-primary/60">
              <QrCode className="size-4 text-primary" aria-hidden="true" /> Baca dari gambar
              <input type="file" className="sr-only" accept={qrImageTypes.join(',')} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void scanQris(index, file); }} /></label>
            : <span className="hidden sm:block" />}
          {target.type === 'QRIS'
            ? <input aria-label="NMID atau kode QRIS" className="st-input font-mono" required maxLength={2048} placeholder="ID1023… atau isi kode QRIS" value={target.value} onChange={e => setTarget(index, { value: e.target.value })} />
            : <input aria-label="Nomor" className="st-input font-mono" required inputMode="tel" maxLength={40} value={target.value} onChange={e => setTarget(index, { value: e.target.value })} />}
          <Button type="button" variant="ghost" size="icon" aria-label="Hapus baris" disabled={targets.length === 1} onClick={() => setTargets(list => list.filter((_, i) => i !== index))}><Trash2 className="size-4" /></Button>
          {fieldError(`targets.${index}.value`)}{fieldError(`targets.${index}.provider`)}
        </div>)}
        {targets.length < 5 && <Button type="button" size="sm" variant="outline" onClick={() => setTargets(list => [...list, { type: 'PHONE', provider: '', value: '' }])}><Plus className="size-4" /> Tambah nomor</Button>}
        {fieldError('targets')}
      </fieldset>

      <div className="space-y-2">
        <p className="text-sm font-medium">Bukti (hanya Super Admin yang bisa membuka)</p>
        <ul className="space-y-1.5">{evidence.map(e => <li key={e.key} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{e.name}</span>
          <span className="st-chip" data-tone={e.status === 'CLEAN' ? 'primary' : e.status === 'REJECTED' ? 'danger' : 'warning'}>
            {e.status === 'CLEAN' ? 'Siap' : e.status === 'REJECTED' ? 'Ditolak' : 'Diperiksa…'}</span>
          <Button type="button" variant="ghost" size="icon" aria-label={'Lepas ' + e.name} onClick={() => setEvidence(list => list.filter(x => x.key !== e.key))}><X className="size-4" /></Button>
        </li>)}</ul>
        {evidence.length < 6 && <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm hover:border-primary/60">
          <FilePlus2 className="size-4 text-primary" aria-hidden="true" /> Unggah bukti transfer atau tangkapan layar
          <input type="file" className="sr-only" accept={uploadAccept} multiple onChange={e => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} /></label>}
        {fieldError('evidenceIds')}
      </div>

      <div className="st-field"><label htmlFor="source-note">Catatan internal (opsional)</label>
        <textarea id="source-note" name="note" className="st-textarea !min-h-20" maxLength={1000} placeholder="Tidak tampil ke publik." /></div>
      {errors.form && <p role="alert" className="st-error">{errors.form}</p>}
      <Button type="submit" className="w-full" disabled={pending || evidence.some(e => e.status === 'UPLOADING' || e.status === 'PENDING')}>
        {pending ? 'Menyimpan…' : 'Simpan kasus'}</Button>
    </form>
  </Dialog>;
}

function CaseDialog({ id, onClose, onChanged }: { id?: string; onClose(): void; onChanged(): void }) {
  const { data, error, setData } = useApi<CaseDetail>(id ? '/admin/public-sources/' + id : null);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const media: MediaFile[] = (data?.evidence ?? []).map(file => ({ ...file, size: file.size ?? 0 })).filter(isMedia);
  async function toggle() {
    if (!data) return;
    setPending(true);
    try {
      setData(await api<CaseDetail>(`/admin/public-sources/${data.id}/visibility`, { body: { hidden: data.status === 'ACTIVE', reason } }));
      sileo.success({ title: data.status === 'ACTIVE' ? 'Kasus disembunyikan' : 'Kasus ditayangkan lagi' });
      setReason(''); onChanged();
    } catch (cause) { sileo.error({ title: 'Gagal', description: errorMessage(cause) }); } finally { setPending(false); }
  }
  return <Dialog open={!!id} onOpenChange={value => { if (!value) { setReason(''); setViewing(null); onClose(); } }} wide title="Detail kasus sumber publik">
    {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
    {!data || data.id !== id ? <div className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" /> : <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="st-chip" data-tone={data.status === 'ACTIVE' ? 'primary' : 'neutral'}>{data.status === 'ACTIVE' ? 'Tayang' : 'Disembunyikan'}</span>
        <span>Unggahan di {sourceText(data)} {formatMonth(data.postedMonth)} · dicatat @{data.createdBy.alias} {formatTime(data.createdAt)} · tinjau ulang {data.reviewAt}</span>
      </div>
      <p className="text-base font-semibold">{data.modus}</p>
      <div className="flex flex-wrap gap-1.5">{data.targets.map(t => <span key={t.type + t.identifier} className="st-chip font-mono">{targetText(t)}</span>)}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-primary underline">
          Buka unggahan sumber <ExternalLink className="size-3.5" aria-hidden="true" /></a>
        {data.roomCode && <Link href={'/sumber/' + data.roomCode} className="inline-flex items-center gap-1.5 text-primary underline">
          Buka diskusi & canvas <MessagesSquare className="size-3.5" aria-hidden="true" /></Link>}
      </div>
      {data.note && <p className="rounded-lg bg-muted p-3 text-muted-foreground">{data.note}</p>}
      {data.hiddenReason && <p className="text-muted-foreground">Alasan disembunyikan: {data.hiddenReason}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{data.evidence.map(file => file.mime.startsWith('image/')
        ? <button key={file.id} type="button" onClick={() => setViewing(media.findIndex(m => m.id === file.id))} aria-label={'Perbesar bukti: ' + file.name}
          className="block cursor-zoom-in overflow-hidden rounded-lg border transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
          {/* eslint-disable-next-line @next/next/no-img-element -- private file streamed by the API */}
          <img src={fileUrl(file.id, { thumb: true })} alt="" className="aspect-[4/3] w-full object-cover" /></button>
        : <a key={file.id} href={fileUrl(file.id, { download: true })} className="flex items-center gap-2 rounded-lg border p-3"><Paperclip className="size-4" />{file.name}</a>)}</div>
      {data.corrections.length > 0 && <section><h3 className="font-semibold">Permintaan koreksi</h3>
        <ul className="mt-2 space-y-2">{data.corrections.map(c => <li key={c.id} className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">@{c.reporter.alias} · {relative(c.createdAt)} · {c.status === 'OPEN' ? 'Terbuka' : c.status === 'RESOLVED' ? 'Diterima' : 'Ditolak'}</p>
          <p className="mt-1">{c.reason}</p>{c.resolution && <p className="mt-1 text-muted-foreground">Keputusan: {c.resolution}</p>}
        </li>)}</ul></section>}
      <div className="space-y-2 border-t pt-4">
        <div className="st-field"><label htmlFor="case-reason">{data.status === 'ACTIVE' ? 'Alasan menyembunyikan' : 'Alasan menayangkan lagi'}</label>
          <input id="case-reason" className="st-input" minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>
        <Button variant={data.status === 'ACTIVE' ? 'destructive' : 'default'} disabled={pending || reason.trim().length < 5} onClick={() => void toggle()}>
          {data.status === 'ACTIVE' ? <><EyeOff className="size-4" /> Sembunyikan</> : <><Eye className="size-4" /> Tayangkan lagi</>}</Button>
      </div>
      <Lightbox files={media} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
    </div>}
  </Dialog>;
}

function Corrections() {
  const [status, setStatus] = useState('OPEN');
  const paging = usePaging(status);
  const { data, error, reload } = useApi<Paged<CorrectionRow>>(`/admin/public-sources/corrections?status=${status}&${paging.query}`);
  const [active, setActive] = useState<CorrectionRow>();
  const [resolution, setResolution] = useState('');
  const [pending, setPending] = useState(false);
  async function decide(action: 'HIDE_CASE' | 'KEEP') {
    if (!active) return;
    setPending(true);
    try {
      await api(`/admin/public-sources/corrections/${active.id}/resolve`, { body: { action, resolution } });
      sileo.success({ title: action === 'HIDE_CASE' ? 'Koreksi diterima, kasus disembunyikan' : 'Koreksi ditolak, kasus tetap tayang' });
      setActive(undefined); setResolution(''); void reload();
    } catch (cause) { sileo.error({ title: 'Gagal', description: errorMessage(cause) }); } finally { setPending(false); }
  }
  return <div className="space-y-4">
    <div className="flex gap-2">{[['OPEN', 'Terbuka'], ['RESOLVED', 'Diterima'], ['DISMISSED', 'Ditolak']].map(([value, label]) =>
      <Button key={value} size="sm" variant={status === value ? 'secondary' : 'ghost'} onClick={() => setStatus(value)}>{label}</Button>)}</div>
    {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
    <div id={paging.anchorId} className="scroll-mt-4" />
    {data && !data.items.length && <p className="st-card p-6 text-center text-sm text-muted-foreground">Tidak ada permintaan koreksi pada status ini.</p>}
    <ul className="space-y-3">{data?.items.map(row => <li key={row.id} className="st-card p-4 text-sm">
      <p className="text-xs text-muted-foreground">@{row.reporter.alias} · {relative(row.createdAt)}</p>
      <p className="mt-2 font-semibold">{row.case.modus}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{row.case.targets.map(t => <span key={t.type + t.identifier} className="st-chip font-mono">{targetText(t)}</span>)}</div>
      <p className="mt-3"><span className="text-muted-foreground">Penjelasan: </span>{row.reason}</p>
      {row.resolution && <p className="mt-2 text-muted-foreground">Keputusan: {row.resolution}</p>}
      {row.status === 'OPEN' && <Button size="sm" className="mt-3" onClick={() => setActive(row)}>Tinjau</Button>}
    </li>)}</ul>
    {data && <Pagination label="permintaan" page={paging.page} pageSize={paging.pageSize} total={data.total} onPage={paging.setPage} onPageSize={paging.setPageSize} />}
    <Dialog open={!!active} onOpenChange={value => { if (!value) { setActive(undefined); setResolution(''); } }} title="Putuskan permintaan koreksi"
      description="Keputusan tercatat di audit dan dikirim ke pengaju lewat notifikasi.">
      <div className="space-y-4">
        <div className="st-field"><label htmlFor="correction-resolution">Catatan keputusan</label>
          <textarea id="correction-resolution" className="st-textarea" minLength={5} maxLength={1000} value={resolution} onChange={e => setResolution(e.target.value)} /></div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={pending || resolution.trim().length < 5} onClick={() => void decide('KEEP')}><Eye className="size-4" /> Tetap tayang</Button>
          <Button variant="destructive" disabled={pending || resolution.trim().length < 5} onClick={() => void decide('HIDE_CASE')}><EyeOff className="size-4" /> Terima dan sembunyikan</Button>
        </div>
      </div>
    </Dialog>
  </div>;
}
