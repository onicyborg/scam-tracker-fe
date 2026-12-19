'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Info, MapPin, Upload } from 'lucide-react';
import { sileo } from 'sileo';
import { loadReference } from '@/components/app/checker';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { api, ApiError, errorMessage, uploadAccept, uploadFile } from '@/lib/api';
import type { District, IntelItem, Reference } from '@/lib/types';
import { cn } from '@/lib/utils';
import { kindLabel, kindMeta, SOURCE_ROOT_LABEL, valueLabel } from './kinds';
import { PointPicker, type Point } from './point-map';
import { QrInput } from '@/components/checker/qr-input';
import '@/components/checker/checker.css';

let districtCache: Promise<District[]> | undefined;
export const loadDistricts = () => (districtCache ??= api<District[]>('/reference/districts').catch(error => { districtCache = undefined; throw error; }));

export function DistrictPicker({ value, onChange, id, invalid }: { value: string; onChange(code: string): void; id: string; invalid?: boolean }) {
  const [districts, setDistricts] = useState<District[]>([]);
  useEffect(() => { void loadDistricts().then(setDistricts).catch(() => undefined); }, []);
  const options = useMemo(() => districts.map(d => ({ value: d.code, label: d.name, detail: d.province })), [districts]);
  return <Combobox id={id} value={value} onChange={onChange} options={options} invalid={invalid}
    icon={<MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />}
    placeholder="Pilih kota atau kabupaten" searchPlaceholder="Cari kota, kabupaten, atau provinsi…" empty="Wilayah tidak ditemukan." />;
}

export function itemTitle(item: IntelItem, rootLabel = 'Laporan') {
  return item.kind === 'REPORT' ? rootLabel + ': ' + item.label : kindLabel(item.kind) + ': ' + (item.providerLabel ? item.providerLabel + ' ' : '') + item.label;
}

export function AddInfoDialog({ open, onOpenChange, code, items, parentId, source, accountable = false, onAdded }: {
  open: boolean; onOpenChange(open: boolean): void; code: string; items: IntelItem[]; parentId?: string;
  source?: { messageId: string; text: string; attachmentId?: string | null };
  /** Public-source rooms publish additions at once, so the contributor vouches for them first. */
  accountable?: boolean; onAdded(): void;
}) {
  const [reference, setReference] = useState<Reference>();
  const [parent, setParent] = useState(parentId ?? '');
  const [kind, setKind] = useState('');
  const [provider, setProvider] = useState('');
  const [value, setValue] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [point, setPoint] = useState<Point | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [relation, setRelation] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<{ id: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverErrors, setErrors] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const [agreed, setAgreed] = useState(false);

  useEffect(() => { void loadReference().then(setReference).catch(() => undefined); }, []);
  useEffect(() => {
    if (!open) return;
    setParent(parentId ?? ''); setKind(''); setProvider(''); setValue(''); setDistrictCode(''); setPoint(null); setOwnerName(''); setRelation('');
    setNote(source?.text.slice(0, 1000) ?? ''); setErrors({}); setFormError(''); setTried(false); setAgreed(false);
    setAttachment(source?.attachmentId ? { id: source.attachmentId, name: 'Lampiran dari pesan' } : null);
  }, [open, parentId, source]);

  const parents = items.filter(item => item.status !== 'REJECTED' && !item.hidden);
  const providers = kind === 'BANK' ? reference?.banks : kind === 'WALLET' ? reference?.wallets : kind === 'SOCIAL' ? reference?.socialPlatforms : undefined;
  const hint = reference?.intelKinds.find(k => k.code === kind)?.hint;

  async function upload(file: File) {
    setUploading(true); setErrors(current => ({ ...current, attachmentId: '' }));
    try {
      const result = await uploadFile(file, 'INTEL');
      if (result.status !== 'CLEAN') throw new Error(result.note ?? 'Berkas ditolak pemeriksaan keamanan.');
      setAttachment({ id: result.id, name: file.name });
    } catch (cause) {
      setErrors(current => ({ ...current, attachmentId: cause instanceof Error && !(cause instanceof ApiError) ? cause.message : errorMessage(cause) }));
    } finally { setUploading(false); }
  }

  function rules() {
    const local: Record<string, string> = {};
    if (!parent) local.parentId = 'Pilih informasi yang terkait.';
    if (!kind) local.kind = 'Pilih jenis informasi.';
    if (relation.trim().length < 3) local.relation = 'Jelaskan hubungannya.';
    if (accountable && !agreed) local.agreeAccountable = 'Setujui pernyataan ini sebelum mengirim.';
    return local;
  }
  // After the first submit the local rules re-run on every change; a server error disappears once its field is edited.
  const errors: Record<string, string> = { ...serverErrors, ...(tried ? rules() : {}) };
  const edited = (key: string) => setErrors(current => key in current ? Object.fromEntries(Object.entries(current).filter(([k]) => k !== key)) : current);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (Object.keys(rules()).length) return;
    setErrors(current => (current.attachmentId ? { attachmentId: current.attachmentId } : {}) as Record<string, string>);
    setPending(true); setFormError('');
    try {
      const result = await api<{ status: string }>(`/reports/${code}/intel`, { body: {
        parentId: parent, kind, provider: provider || null, value, districtCode: districtCode || null, relation, note: note || null,
        point: kind === 'LOCATION' ? point : null, ownerName: ['BANK', 'WALLET'].includes(kind) ? ownerName.trim() || null : null,
        sourceMessageId: source?.messageId ?? null, attachmentId: attachment?.id ?? null,
        ...(accountable ? { agreeAccountable: true } : {}),
      } });
      sileo.success({ title: result.status === 'APPROVED' ? 'Informasi ditambahkan ke canvas' : 'Usulan terkirim', description: result.status === 'APPROVED' ? undefined : 'Pelapor atau moderator akan meninjau usulanmu.' });
      onAdded(); onOpenChange(false);
    } catch (cause) {
      if (cause instanceof ApiError && Object.keys(cause.fieldErrors).length) setErrors(cause.fieldErrors);
      setFormError(errorMessage(cause));
    } finally { setPending(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} wide title={source ? 'Jadikan informasi di canvas' : 'Tambah informasi'}
      description="Satu informasi = satu kepingan petunjuk tentang pelaku. Setiap informasi wajib terhubung ke informasi lain yang sudah ada.">
      <form onSubmit={submit} className="space-y-5">
        <div className="st-field">
          <label htmlFor="info-parent">1. Terhubung ke informasi mana?</label>
          <select id="info-parent" className="st-select" value={parent} aria-invalid={!!errors.parentId} onChange={event => { setParent(event.target.value); edited('parentId'); }}>
            <option value="">Pilih informasi induk…</option>
            {parents.map(item => <option key={item.id} value={item.id}>{(item.status === 'PROPOSED' ? '[Usulan] ' : '') + itemTitle(item, accountable ? SOURCE_ROOT_LABEL : undefined)}</option>)}
          </select>
          <p className="st-hint">Contoh: nomor e-wallet yang menerima dana dari sebuah rekening dihubungkan ke rekening tersebut.</p>
          {errors.parentId && <p className="st-error">{errors.parentId}</p>}
        </div>
        <fieldset className="st-field">
          <legend className="st-label mb-2">2. Jenis informasi</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(reference?.intelKinds ?? []).map(option => {
              const meta = kindMeta[option.code];
              const Icon = meta?.icon ?? Info;
              return <label key={option.code} className={cn('flex min-h-[4.5rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border p-2 text-center text-xs font-medium transition-colors motion-reduce:transition-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                kind === option.code ? 'border-primary bg-accent text-foreground' : 'text-muted-foreground hover:border-input hover:text-foreground')}>
                <input type="radio" name="kind" className="sr-only" checked={kind === option.code} onChange={() => { setKind(option.code); setProvider(''); setValue(''); if (!source?.attachmentId) setAttachment(null); ['kind', 'provider', 'value', 'districtCode'].forEach(edited); }} />
                <Icon className="size-5" style={{ color: meta?.color }} aria-hidden="true" />{option.label}
              </label>;
            })}
          </div>
          {hint && <p className="st-hint mt-2">{hint}</p>}
          {errors.kind && <p className="st-error">{errors.kind}</p>}
        </fieldset>
        {kind && <div className="grid gap-4 sm:grid-cols-2">
          {providers && <div className="st-field">
            <label htmlFor="info-provider">{kind === 'SOCIAL' ? 'Platform' : kind === 'BANK' ? 'Bank' : 'E-wallet'}</label>
            <select id="info-provider" className="st-select" value={provider} aria-invalid={!!errors.provider} onChange={event => { setProvider(event.target.value); edited('provider'); }}>
              <option value="">Pilih…</option>
              {providers.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
            {errors.provider && <p className="st-error">{errors.provider}</p>}
          </div>}
          {kind === 'LOCATION' ? <div className="st-field sm:col-span-2">
            <label htmlFor="info-district">Kota / kabupaten</label>
            <DistrictPicker id="info-district" value={districtCode} onChange={code => { setDistrictCode(code); setPoint(null); edited('districtCode'); }} invalid={!!errors.districtCode} />
            {errors.districtCode && <p className="st-error">{errors.districtCode}</p>}
            {districtCode && <div className="mt-2 space-y-1.5">
              <span className="st-label">Titik perkiraan (opsional)</span>
              <PointPicker value={point} onChange={setPoint} districtCode={districtCode} />
            </div>}
          </div> : kind === 'QRIS' ? <div className="st-field sm:col-span-2">
            <span className="st-label">Gambar atau kode QRIS</span>
            <QrInput payload={value} selectPayload={next => { setValue(next); edited('value'); }} readyLabel="QRIS terbaca"
              onImage={image => { if (!image) { setAttachment(null); return; } void upload(image instanceof File ? image : new File([image], 'qris-kamera.jpg', { type: image.type || 'image/jpeg' })); }} />
            {uploading && <p className="st-hint">Menyimpan gambar QRIS…</p>}
            {attachment && !uploading && <p className="st-hint">Gambar QRIS ikut ditampilkan di canvas.</p>}
            {errors.value && <p className="st-error">{errors.value}</p>}
          </div> : <div className={cn('st-field', !providers && 'sm:col-span-2')}>
            <label htmlFor="info-value">{valueLabel[kind]}</label>
            <input id="info-value" className="st-input" value={value} aria-invalid={!!errors.value} maxLength={kind === 'QRIS' ? 1024 : 120}
              onChange={event => { setValue(event.target.value); edited('value'); }} autoComplete="off" />
            {errors.value && <p className="st-error">{errors.value}</p>}
          </div>}
          {['BANK', 'WALLET'].includes(kind) && <div className="st-field sm:col-span-2">
            <label htmlFor="info-owner">Nama penerima (opsional)</label>
            <input id="info-owner" className="st-input" value={ownerName} maxLength={80} autoComplete="off" onChange={event => setOwnerName(event.target.value)} placeholder="Sesuai bukti transfer, contoh: BUDI SANTOSO" />
            <p className="st-hint">Tamu hanya melihat inisialnya.</p>
          </div>}
          {kind === 'EVIDENCE' && <div className="st-field sm:col-span-2">
            <span className="st-label">Berkas bukti</span>
            {attachment ? <p className="rounded-lg border bg-accent/40 px-3 py-2 text-sm">{attachment.name} <Button type="button" variant="link" size="sm" onClick={() => setAttachment(null)}>Ganti</Button></p>
              : <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:border-primary hover:text-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                <Upload className="size-4" /> {uploading ? 'Mengunggah dan memeriksa…' : 'Pilih gambar atau PDF (maks. 8 MB)'}
                <input type="file" className="sr-only" accept={uploadAccept} disabled={uploading} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
              </label>}
            {errors.attachmentId && <p className="st-error">{errors.attachmentId}</p>}
          </div>}
        </div>}
        {kind && <div className="st-field">
          <label htmlFor="info-relation">3. Apa hubungannya dengan informasi induk?</label>
          <input id="info-relation" className="st-input" value={relation} aria-invalid={!!errors.relation} maxLength={160} onChange={event => { setRelation(event.target.value); edited('relation'); }}
            placeholder="contoh: Dana dari rekening dipindahkan ke sini" />
          <div className="flex flex-wrap gap-1.5">{kindMeta[kind]?.relations.map(text => <button key={text} type="button" className="st-chip hover:border-primary" onClick={() => { setRelation(text); edited('relation'); }}>{text}</button>)}</div>
          {errors.relation && <p className="st-error">{errors.relation}</p>}
        </div>}
        {kind && <div className="st-field">
          <label htmlFor="info-note">Catatan atau sumber (opsional)</label>
          <textarea id="info-note" className="st-textarea" rows={3} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} placeholder="Dari mana kamu mengetahui informasi ini?" />
        </div>}
        {accountable && kind && <div className="space-y-1.5">
          <label className="flex cursor-pointer gap-3 rounded-lg border bg-warning-surface/60 p-3 text-sm leading-relaxed">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={agreed} aria-invalid={!!errors.agreeAccountable}
              onChange={event => { setAgreed(event.target.checked); edited('agreeAccountable'); }} />
            <span>Saya menyatakan informasi ini benar sepengetahuan saya dan bisa saya pertanggungjawabkan. Informasi langsung tayang tanpa ditinjau,
              dan saya menanggung akibatnya bila keliru atau menyesatkan sesuai <Link href="/syarat#sumber-publik" target="_blank" rel="noopener" className="text-primary underline">Syarat dan Ketentuan</Link>.</span>
          </label>
          {errors.agreeAccountable && <p className="st-error">{errors.agreeAccountable}</p>}
        </div>}
        {formError && <p role="alert" className="st-error">{formError}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button type="submit" disabled={pending || uploading}>{pending ? 'Mengirim…' : 'Kirim informasi'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
