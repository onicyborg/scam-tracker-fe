'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { subYears } from 'date-fns';
import { ArrowLeft, ArrowRight, Check, CircleAlert, CircleCheck, Clock, RefreshCw, FileText, Loader2, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { sileo } from 'sileo';
import { loadReference } from '@/components/app/checker';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { api, ApiError, errorMessage, uploadAccept, uploadFile, waitForScan } from '@/lib/api';
import { fileSize, rupiah } from '@/lib/format';
import type { Reference } from '@/lib/types';
import { cn } from '@/lib/utils';
import { DistrictPicker, loadDistricts } from './add-info';
import { kindMeta, valueLabel } from './kinds';
import { PointPicker, formatPoint, type Point } from './point-map';
import { QrInput } from '@/components/checker/qr-input';
import { parseQris } from '@/contracts/qris-v1';
import '@/components/checker/checker.css';

/** `image` is the QRIS picture the code was read from, uploaded so it shows on the canvas. */
type Target = { kind: string; provider: string; value: string; ownerName?: string; image?: { id?: string; status: 'UPLOADING' | 'CLEAN' | 'FAILED' } };
type Evidence = { key: string; id?: string; name: string; size: number; status: 'UPLOADING' | 'CLEAN' | 'REJECTED' | 'PENDING'; note?: string | null };
type Draft = { title: string; category: string; story: string; incidentDate: string; lossAmount: string; districtCode: string; point: Point | null; targets: Target[] };
const empty: Draft = { title: '', category: '', story: '', incidentDate: '', lossAmount: '', districtCode: '', point: null, targets: [{ kind: 'BANK', provider: '', value: '' }] };
const storageKey = 'scamtracker:draft-laporan:v3';
const targetKinds = ['BANK', 'WALLET', 'QRIS', 'PHONE', 'WEBSITE', 'SOCIAL'];
const steps = ['Kejadian', 'Tujuan & kontak pelaku', 'Bukti', 'Tinjau & terbitkan'];

export function ReportWizard() {
  const router = useRouter();
  const [reference, setReference] = useState<Reference>();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(empty);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  // Rules run live for every step the user already tried to leave; server errors stay until their field is edited.
  const [checked, setChecked] = useState<number[]>([]);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [agreeTried, setAgreeTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [districtName, setDistrictName] = useState('');

  useEffect(() => { void loadReference().then(setReference).catch(() => undefined); }, []);
  useEffect(() => { try { const saved = localStorage.getItem(storageKey); if (saved) setDraft({ ...empty, ...JSON.parse(saved) }); } catch { /* ignore */ } }, []);
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(draft)); }, [draft]);
  useEffect(() => { if (draft.districtCode) void loadDistricts().then(list => setDistrictName(list.find(d => d.code === draft.districtCode)?.name ?? '')); else setDistrictName(''); }, [draft.districtCode]);

  const forget = (match: (key: string) => boolean) => setServerErrors(current =>
    Object.keys(current).some(match) ? Object.fromEntries(Object.entries(current).filter(([key]) => !match(key))) : current);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => { setDraft(current => ({ ...current, [key]: value })); forget(k => k === key || (key === 'targets' && k.startsWith('targets'))); };
  const setTarget = (index: number, patch: Partial<Target>) => {
    setDraft(current => ({ ...current, targets: current.targets.map((t, i) => i === index ? { ...t, ...patch } : t) }));
    forget(k => k.startsWith(`targets.${index}.`));
  };

  function rules(index: number) {
    const next: Record<string, string> = {};
    if (index === 0) {
      if (draft.title.trim().length < 8) next.title = 'Judul minimal 8 karakter, misalnya “Penjual ponsel fiktif di marketplace”.';
      if (!draft.category) next.category = 'Pilih kategori.';
      if (draft.story.trim().length < 40) next.story = 'Ceritakan kronologi minimal 40 karakter.';
      if (draft.incidentDate && draft.incidentDate > new Date().toISOString().slice(0, 10)) next.incidentDate = 'Tanggal tidak boleh di masa depan.';
    }
    if (index === 1) draft.targets.forEach((t, i) => {
      if (['BANK', 'WALLET', 'SOCIAL'].includes(t.kind) && !t.provider) next[`targets.${i}.provider`] = 'Pilih penyedia.';
      if (!t.value.trim()) next[`targets.${i}.value`] = t.kind === 'QRIS' ? 'Unggah gambar, pindai, atau tempel kode QRIS.' : 'Wajib diisi.';
      else if (t.kind === 'QRIS' && parseQris(t.value.trim()).status !== 'VALID') next[`targets.${i}.value`] = 'Kode ini bukan QRIS pembayaran yang lengkap. Coba gambar QRIS lain.';
    });
    if (index === 2) {
      if (!evidence.some(e => e.status === 'CLEAN')) next.attachmentIds = 'Lampirkan minimal satu bukti yang lolos pemeriksaan.';
      if (evidence.some(e => e.status === 'UPLOADING' || e.status === 'PENDING')) next.attachmentIds = 'Tunggu sampai semua bukti selesai diperiksa.';
    }
    return next;
  }
  function validate(index: number) {
    setChecked(current => current.includes(index) ? current : [...current, index]);
    return !Object.keys(rules(index)).length;
  }
  const live = checked.includes(step) ? rules(step) : {};
  const errors: Record<string, string> = { ...serverErrors, ...live };
  if (agreeTried && (!agreeTerms || !agreePrivacy)) errors.agree = 'Centang kedua persetujuan untuk menerbitkan laporan.';
  /** A required field the user was already checked on and that now passes. */
  const valid = (key: string, filled = true) => checked.includes(step) && filled && !errors[key];
  function go(next: number) { if (next < step || validate(step)) { setStep(next); window.scrollTo({ top: 0, behavior: 'smooth' }); } }

  async function addFiles(files: FileList) {
    for (const file of Array.from(files).slice(0, 10 - evidence.length)) {
      const key = crypto.randomUUID();
      setEvidence(current => [...current, { key, name: file.name, size: file.size, status: 'UPLOADING' }]);
      forget(k => k === 'attachmentIds');
      try {
        const result = await uploadFile(file, 'EVIDENCE');
        setEvidence(current => current.map(e => e.key === key ? { ...e, id: result.id, status: result.status, note: result.note } : e));
      } catch (cause) {
        setEvidence(current => current.map(e => e.key === key ? { ...e, status: 'REJECTED', note: errorMessage(cause) } : e));
      }
    }
  }

  /** Uploads the QRIS picture in the background; the report still goes out without it if the upload fails. */
  async function attachImage(index: number, image: Blob | null) {
    if (!image) { setTarget(index, { image: undefined }); return; }
    const marker = { status: 'UPLOADING' as const };
    setTarget(index, { image: marker });
    const update = (next: Target['image']) => setDraft(current => ({ ...current, targets: current.targets.map((t, i) => i === index && t.image === marker ? { ...t, image: next } : t) }));
    try {
      const file = image instanceof File ? image : new File([image], 'qris-kamera.jpg', { type: image.type || 'image/jpeg' });
      const result = await uploadFile(file, 'INTEL');
      update(result.status === 'CLEAN' ? { id: result.id, status: 'CLEAN' } : { status: 'FAILED' });
    } catch { update({ status: 'FAILED' }); }
  }

  async function recheck(key: string, id: string) {
    setEvidence(current => current.map(e => e.key === key ? { ...e, status: 'UPLOADING', note: null } : e));
    try {
      const result = await waitForScan(id);
      setEvidence(current => current.map(e => e.key === key ? { ...e, status: result.status, note: result.note } : e));
    } catch (cause) {
      setEvidence(current => current.map(e => e.key === key ? { ...e, status: 'PENDING', note: errorMessage(cause) } : e));
    }
  }

  async function submit() {
    setAgreeTried(true);
    if (!agreeTerms || !agreePrivacy) return;
    setPending(true); setServerErrors({});
    try {
      const result = await api<{ code: string }>('/reports', { headers: { 'Idempotency-Key': idempotencyKey }, body: {
        title: draft.title.trim(), category: draft.category, story: draft.story.trim(), incidentDate: draft.incidentDate || null,
        lossAmount: draft.lossAmount ? Number(draft.lossAmount) : null, districtCode: draft.districtCode || null, point: draft.districtCode ? draft.point : null,
        targets: draft.targets.map(t => ({ kind: t.kind, provider: t.provider || null, value: t.value,
          ownerName: ['BANK', 'WALLET'].includes(t.kind) ? t.ownerName?.trim() || null : null,
          attachmentId: t.kind === 'QRIS' && t.image?.status === 'CLEAN' ? t.image.id : null })),
        attachmentIds: evidence.filter(e => e.status === 'CLEAN' && e.id).map(e => e.id), agreeTerms, agreePrivacy,
      } });
      localStorage.removeItem(storageKey);
      sileo.success({ title: 'Laporan diterbitkan', description: 'Laporanmu sekarang bisa ditemukan lewat Cek tujuan.' });
      router.push('/laporan/' + result.code + '?tab=canvas');
    } catch (cause) {
      if (cause instanceof ApiError && Object.keys(cause.fieldErrors).length) {
        setServerErrors(cause.fieldErrors);
        const first = Object.keys(cause.fieldErrors)[0];
        setStep(first.startsWith('targets') ? 1 : first === 'attachmentIds' ? 2 : first.startsWith('agree') ? 3 : 0);
      }
      sileo.error({ title: 'Laporan belum terkirim', description: errorMessage(cause) });
    } finally { setPending(false); }
  }

  const category = reference?.categories.find(c => c.code === draft.category)?.label;
  const clean = useMemo(() => evidence.filter(e => e.status === 'CLEAN'), [evidence]);
  // Evidence still uploading or being scanned blocks the next step until every file has a verdict.
  const scanning = (step === 2 && evidence.some(e => e.status === 'UPLOADING')) || (step === 1 && draft.targets.some(t => t.image?.status === 'UPLOADING'));
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <ol className="flex gap-2 overflow-x-auto lg:flex-col" aria-label="Langkah">
        {steps.map((label, index) => (
          <li key={label} className="shrink-0">
            <button type="button" onClick={() => go(index)} disabled={index > step} aria-current={index === step ? 'step' : undefined}
              className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm', index === step ? 'bg-accent font-semibold' : 'text-muted-foreground', index < step && 'hover:bg-muted')}>
              <span className={cn('grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold', index < step ? 'border-primary bg-primary text-primary-foreground' : index === step ? 'border-primary text-primary' : '')}>
                {index < step ? <Check className="size-4" /> : index + 1}</span>{label}
            </button>
          </li>
        ))}
      </ol>
      <section className="st-card min-w-0 p-5 sm:p-7">
        {step === 0 && <div className="space-y-5">
          <StepTitle n={1} title="Ceritakan kejadiannya" hint="Tulis faktual dan apa adanya. Hindari tuduhan tanpa bukti dan jangan cantumkan data pribadi orang yang tidak terkait." />
          <Field id="title" label="Judul laporan" error={errors.title} valid={valid('title')}>
            <input id="title" className="st-input" maxLength={120} value={draft.title} aria-invalid={!!errors.title} onChange={e => set('title', e.target.value)} placeholder="contoh: Penjual ponsel fiktif di marketplace" />
          </Field>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field id="category" label="Kategori" error={errors.category} valid={valid('category')}>
              <select id="category" className="st-select" value={draft.category} aria-invalid={!!errors.category} onChange={e => set('category', e.target.value)}>
                <option value="">Pilih kategori…</option>{reference?.categories.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </Field>
            <Field id="incidentDate" label="Tanggal kejadian (opsional)" error={errors.incidentDate} valid={valid('incidentDate', !!draft.incidentDate)}>
              <DatePicker id="incidentDate" value={draft.incidentDate} onChange={value => set('incidentDate', value)} max={new Date()}
                min={subYears(new Date(), 20)} yearNavigation invalid={!!errors.incidentDate} placeholder="Pilih tanggal kejadian" />
            </Field>
            <Field id="lossAmount" label="Perkiraan kerugian (opsional)" hint="Dalam rupiah, tanpa titik.">
              <input id="lossAmount" inputMode="numeric" className="st-input" value={draft.lossAmount} onChange={e => set('lossAmount', e.target.value.replace(/\D/g, '').slice(0, 13))} placeholder="contoh: 3500000" />
            </Field>
            <Field id="district" label="Lokasi kejadian (opsional)" hint="Muncul otomatis sebagai titik di peta.">
              <DistrictPicker id="district" value={draft.districtCode} onChange={code => setDraft(current => ({ ...current, districtCode: code, point: code === current.districtCode ? current.point : null }))} />
            </Field>
          </div>
          {draft.districtCode && <details className="rounded-xl border p-3 text-sm" open={!!draft.point}>
            <summary className="cursor-pointer font-medium">Tandai titik perkiraan di peta (opsional){draft.point && <span className="ml-2 font-mono text-xs text-muted-foreground">{formatPoint(draft.point)}</span>}</summary>
            <p className="mt-1 mb-3 text-muted-foreground">Cukup perkiraan, misalnya tempat COD atau toko. Jangan tandai rumahmu sendiri; titik dibulatkan sekitar 100 meter.</p>
            <PointPicker value={draft.point} onChange={point => set('point', point)} districtCode={draft.districtCode} />
          </details>}
          <Field id="story" label="Kronologi" error={errors.story} valid={valid('story')}
            hint={`${draft.story.trim().length}/5000${draft.story.trim().length < 40 ? ' · minimal 40 karakter' : ''} · Apa yang ditawarkan, bagaimana kamu dihubungi, berapa yang ditransfer, dan apa yang terjadi setelahnya.`}>
            <textarea id="story" className="st-textarea min-h-44" maxLength={5000} value={draft.story} aria-invalid={!!errors.story} onChange={e => set('story', e.target.value)} />
          </Field>
        </div>}

        {step === 1 && <div className="space-y-5">
          <StepTitle n={2} title="Ke mana uang dikirim dan bagaimana pelaku menghubungi?" hint="Data ini menjadi informasi pertama di canvas dan langsung bisa dicocokkan oleh orang lain lewat Cek tujuan." />
          {draft.targets.map((target, index) => {
            const providers = target.kind === 'BANK' ? reference?.banks : target.kind === 'WALLET' ? reference?.wallets : target.kind === 'SOCIAL' ? reference?.socialPlatforms : undefined;
            return <div key={index} className="rounded-xl border bg-background/40 p-4">
              <div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold">Tujuan #{index + 1}</span>
                {draft.targets.length > 1 && <Button size="sm" variant="ghost" onClick={() => set('targets', draft.targets.filter((_, i) => i !== index))}><Trash2 className="size-4" /> Hapus</Button>}</div>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Jenis tujuan">
                {targetKinds.map(kind => { const meta = kindMeta[kind]; return <button key={kind} type="button" role="radio" aria-checked={target.kind === kind}
                  onClick={() => setTarget(index, { kind, provider: '', value: '' })}
                  className={cn('st-chip !min-h-9 !px-3', target.kind === kind && '!border-primary !bg-accent text-foreground')}><meta.icon className="size-3.5" style={{ color: meta.color }} />{meta.label}</button>; })}
              </div>
              <div className={cn('mt-3 grid gap-3', providers && 'sm:grid-cols-2')}>
                {providers && <Field id={`t${index}p`} label={target.kind === 'SOCIAL' ? 'Platform' : target.kind === 'BANK' ? 'Bank' : 'E-wallet'} error={errors[`targets.${index}.provider`]} valid={valid(`targets.${index}.provider`)}>
                  <select id={`t${index}p`} className="st-select" value={target.provider} aria-invalid={!!errors[`targets.${index}.provider`]} onChange={e => setTarget(index, { provider: e.target.value })}>
                    <option value="">Pilih…</option>{providers.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}</select>
                </Field>}
                {target.kind === 'QRIS' ? <div className="st-field" data-valid={valid(`targets.${index}.value`) ? '' : undefined}>
                  <span className="st-label">Gambar atau kode QRIS</span>
                  <p className="st-hint !mt-0">Unggah tangkapan layar atau foto QRIS dari pelaku, atau pindai langsung dengan kamera. Kodenya terbaca otomatis.</p>
                  <QrInput payload={target.value} selectPayload={value => setTarget(index, { value })} onImage={image => void attachImage(index, image)} readyLabel="QRIS terbaca dan siap dilaporkan" candidatesLabel="Pilih kode QRIS milik pelaku" />
                  {target.image && <p className="st-hint flex items-center gap-1.5">{target.image.status === 'UPLOADING' ? <><Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> Menyimpan gambar QRIS untuk canvas…</>
                    : target.image.status === 'CLEAN' ? <><Check className="size-3.5 text-primary" /> Gambar QRIS ikut ditampilkan di canvas.</> : 'Gambar QRIS tidak tersimpan; kodenya tetap dilaporkan.'}</p>}
                  {errors[`targets.${index}.value`] && <p className="st-error" role="alert">{errors[`targets.${index}.value`]}</p>}
                </div> : <Field id={`t${index}v`} label={valueLabel[target.kind]} error={errors[`targets.${index}.value`]} valid={valid(`targets.${index}.value`)}>
                  <input id={`t${index}v`} className="st-input font-mono" value={target.value} aria-invalid={!!errors[`targets.${index}.value`]} autoComplete="off" maxLength={120} onChange={e => setTarget(index, { value: e.target.value })} />
                </Field>}
                {['BANK', 'WALLET'].includes(target.kind) && <Field id={`t${index}o`} label="Nama penerima (opsional)" hint="Sesuai yang tertera saat transfer atau di bukti transfer. Tamu hanya melihat inisialnya.">
                  <input id={`t${index}o`} className="st-input" value={target.ownerName ?? ''} maxLength={80} autoComplete="off" onChange={e => setTarget(index, { ownerName: e.target.value })} placeholder="contoh: BUDI SANTOSO" />
                </Field>}
              </div>
            </div>;
          })}
          {draft.targets.length < 10 && <Button variant="outline" onClick={() => set('targets', [...draft.targets, { kind: 'PHONE', provider: '', value: '' }])}><Plus className="size-4" /> Tambah tujuan atau kontak lain</Button>}
        </div>}

        {step === 2 && <div className="space-y-5">
          <StepTitle n={3} title="Lampirkan bukti" hint="Tangkapan layar percakapan, bukti transfer, atau iklan. Setiap berkas diperiksa keamanannya dan metadata foto (termasuk lokasi GPS) dihapus otomatis." />
          <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center hover:border-primary has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
            <Upload className="size-7 text-primary" /><span className="font-semibold">Pilih berkas bukti</span>
            <span className="text-sm text-muted-foreground">JPG, PNG, WEBP, atau PDF · maks. 8 MB per berkas · hingga 10 berkas</span>
            <input type="file" multiple className="sr-only" accept={uploadAccept} onChange={e => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
          </label>
          {errors.attachmentIds && <p className="st-error" role="alert">{errors.attachmentIds}</p>}
          <ul className="space-y-2">{evidence.map(file => <li key={file.key} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
            {file.status === 'CLEAN' ? <Check className="size-5 text-primary" /> : file.status === 'REJECTED' ? <CircleAlert className="size-5 text-destructive" /> : file.status === 'PENDING' ? <Clock className="size-5 text-warning" /> : <Loader2 className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{file.name}</span>
              <span className="text-xs text-muted-foreground">{fileSize(file.size)} · {file.status === 'CLEAN' ? 'Lolos pemeriksaan' : file.status === 'REJECTED' ? file.note ?? 'Ditolak' : file.status === 'PENDING' ? file.note ?? 'Pemeriksaan belum selesai.' : 'Memeriksa keamanan…'}</span></span>
            {file.status === 'PENDING' && file.id && <Button size="sm" variant="outline" onClick={() => void recheck(file.key, file.id!)}><RefreshCw className="size-4" /> Cek lagi</Button>}
            <Button size="icon-sm" variant="ghost" aria-label={'Hapus ' + file.name} onClick={() => { setEvidence(list => list.filter(e => e.key !== file.key)); forget(k => k === 'attachmentIds'); }}><Trash2 /></Button>
          </li>)}</ul>
        </div>}

        {step === 3 && <div className="space-y-5">
          <StepTitle n={4} title="Tinjau lalu terbitkan" hint="Laporan langsung tayang untuk publik setelah kamu menyetujui syarat dan kebijakan privasi." />
          <dl className="divide-y rounded-xl border text-sm">
            {[['Judul', draft.title], ['Kategori', category ?? '-'], ['Tanggal', draft.incidentDate || '-'], ['Kerugian', draft.lossAmount ? rupiah(Number(draft.lossAmount)) : '-'], ['Lokasi', districtName ? districtName + (draft.point ? ' · ' + formatPoint(draft.point) : '') : '-'],
              ['Tujuan & kontak', draft.targets.map(t => kindMeta[t.kind].label + ' ' + (t.kind === 'QRIS' ? (t.image?.status === 'CLEAN' ? 'dengan gambar' : 'terbaca') : t.value) + (t.ownerName?.trim() ? ' a.n. ' + t.ownerName.trim() : '')).join(' · ')], ['Bukti', clean.length + ' berkas']].map(([k, v]) =>
              <div key={k} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 p-3"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>)}
          </dl>
          <details className="rounded-xl border p-3 text-sm"><summary className="cursor-pointer font-medium">Lihat kronologi</summary><p className="mt-2 whitespace-pre-wrap text-muted-foreground">{draft.story}</p></details>
          <div className="space-y-3 rounded-xl border border-primary/30 bg-accent/30 p-4 text-sm">
            <p className="flex gap-2 font-medium"><ShieldCheck className="size-5 shrink-0 text-primary" /> Publik melihatmu sebagai persona, bukan nama asli.</p>
            <p className="text-muted-foreground">Identitas terverifikasimu disimpan terenkripsi dan hanya dibuka Super Admin bila ada proses hukum, misalnya laporan pencemaran nama baik. Pastikan laporanmu jujur dan dapat dipertanggungjawabkan.</p>
            <label className="flex gap-3"><input type="checkbox" className="mt-1 size-4" checked={agreeTerms} onChange={e => setAgreeTerms(e.target.checked)} />
              <span>Saya menyatakan laporan ini benar sesuai pengalaman saya dan menyetujui <Link href="/syarat" target="_blank" className="text-primary underline">Syarat & Ketentuan</Link>.</span></label>
            <label className="flex gap-3"><input type="checkbox" className="mt-1 size-4" checked={agreePrivacy} onChange={e => setAgreePrivacy(e.target.checked)} />
              <span>Saya memahami <Link href="/privasi" target="_blank" className="text-primary underline">Kebijakan Privasi</Link>, termasuk bahwa laporan langsung tampil untuk publik.</span></label>
            {errors.agree && <p className="st-error" role="alert">{errors.agree}</p>}
          </div>
        </div>}

        <div className="mt-8 flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-between">
          {step > 0 ? <Button variant="outline" onClick={() => go(step - 1)}><ArrowLeft className="size-4" /> Kembali</Button> : <span />}
          {step < 3 ? <Button onClick={() => go(step + 1)} disabled={scanning}>
            {scanning ? <><Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> Memeriksa bukti…</> : <>Lanjut <ArrowRight className="size-4" /></>}</Button>
            : <Button onClick={() => void submit()} disabled={pending}><FileText className="size-4" /> {pending ? 'Menerbitkan…' : 'Terbitkan laporan'}</Button>}
        </div>
      </section>
    </div>
  );
}

function StepTitle({ n, title, hint }: { n: number; title: string; hint: string }) {
  return <div><p className="font-mono text-xs uppercase tracking-[0.14em] text-primary">Langkah {n} dari 4</p><h2 className="mt-1 text-xl font-semibold">{title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hint}</p></div>;
}
function Field({ id, label, hint, error, valid, children }: { id: string; label: string; hint?: string; error?: string; valid?: boolean; children: ReactNode }) {
  return <div className="st-field" data-valid={valid && !error ? '' : undefined}>
    <label htmlFor={id} className="flex items-center gap-1.5">{label}
      {valid && !error && <CircleCheck className="size-3.5 text-primary" aria-label="Sudah sesuai" />}</label>
    {children}
    {hint && !error && <p className="st-hint">{hint}</p>}
    {error && <p className="st-error" id={id + '-error'} role="alert">{error}</p>}
  </div>;
}
