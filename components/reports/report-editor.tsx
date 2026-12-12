'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, formatISO, parseISO } from 'date-fns';
import { id as indonesian } from 'date-fns/locale';
import { ArrowLeft, CalendarDays, CheckCircle2, CircleAlert, FileText, Landmark, LockKeyhole, Save, Send, Upload } from 'lucide-react';
import { agreement, categories, losses, relations, type ReportFields, type ReportView } from '@/contracts/reports-v1';
import type { Providers } from '@/contracts/checker-v1';
import { parseQris } from '@/contracts/qris-v1';
import { qrImageTypes, readQrImage } from '@/components/checker/read-qr';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ReportRequestError, reportError, reportLabels, reportRequest, writeReport } from './api';
import { EvidencePanel } from './evidence-panel';
import { Turnstile, turnstileSiteKey } from '@/components/operations/turnstile';

type NextFields = Omit<ReportFields, 'target'> & {
  target?: { type: 'BANK' | 'WALLET'; provider: string; value: string } | { type: 'QRIS'; value: string } | null;
};
type Reference = { categories: { code: string; label: string }[]; agreement: { version: string; text: string } };

function formFields(form: HTMLFormElement, type: string): NextFields {
  const raw = new FormData(form);
  const rawValue = (key: string) => String(raw.get(key) ?? '').trim() || undefined;
  const value = rawValue('targetValue');
  const loss = rawValue('loss') as ReportFields['loss'];
  const target: NextFields['target'] = raw.get('removeTarget') ? null : value && type === 'QRIS' ? { type, value }
    : value && (type === 'BANK' || type === 'WALLET') ? { type, provider: rawValue('provider') ?? '', value } : undefined;
  return {
    target, category: rawValue('category'), chronology: rawValue('chronology'), occurredOn: rawValue('occurredOn'),
    relationship: rawValue('relationship') as ReportFields['relationship'], loss,
    amountMinor: loss === 'KNOWN_AMOUNT' ? rawValue('amountMinor') : undefined,
    currency: loss === 'KNOWN_AMOUNT' ? rawValue('currency') : undefined,
  };
}

export function ReportEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [report, setReport] = useState<ReportView>();
  const [providers, setProviders] = useState<Providers>();
  const [reference, setReference] = useState<Reference>({ categories: [...categories], agreement });
  const [type, setType] = useState('');
  const [loss, setLoss] = useState<ReportFields['loss']>();
  const [occurredOn, setOccurredOn] = useState<ReportFields['occurredOn']>();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileWidget, setTurnstileWidget] = useState(0);
  const [response, setResponse] = useState('');
  const [reason, setReason] = useState('');
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [qrCandidates, setQrCandidates] = useState<{ value: string; lastDigits: string }[]>([]);
  const [selectedQr, setSelectedQr] = useState('');
  const [qrError, setQrError] = useState('');
  const [readingQr, setReadingQr] = useState(false);
  const qrFile = useRef<HTMLInputElement>(null);
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    const next = await reportRequest<ReportView>('/reports/' + id);
    setReport(next);
    return next;
  }, [id]);

  useEffect(() => {
    const abort = new AbortController();
    if (id) void reportRequest<ReportView>('/reports/' + id, { signal: abort.signal }).then(next => {
      setReport(next);
      setLoss(next.fields.loss);
      setOccurredOn(next.fields.occurredOn);
    }).catch(cause => { if (!abort.signal.aborted) setLoadError(reportError(cause)); });
    void reportRequest<Providers>('/reference/providers', { signal: abort.signal }).then(setProviders).catch(() => {});
    void reportRequest<Reference>('/reference/report-categories', { signal: abort.signal }).then(setReference).catch(() => {});
    return () => abort.abort();
  }, [id]);

  function failed(cause: unknown) {
    setError(reportError(cause));
    setFieldErrors(cause instanceof ReportRequestError ? cause.data.fieldErrors ?? {} : {});
  }

  function selectDate(date?: Date) {
    const selected = date ? formatISO(date, { representation: 'date' }) : undefined;
    if (selected !== occurredOn) {
      setOccurredOn(selected);
      setDirty(true);
    }
    setDatePickerOpen(false);
  }

  function selectTargetType(next: string) {
    setType(next);
    setQrCandidates([]);
    setSelectedQr('');
    setQrError('');
  }

  async function readQris(file: File) {
    setReadingQr(true);
    setQrError('');
    setFieldErrors(errors => ({ ...errors, target: '' }));
    setQrCandidates([]);
    setSelectedQr('');
    try {
      const codes = await readQrImage(file);
      const candidates = codes.flatMap(value => {
        const result = parseQris(value);
        return result.status === 'VALID' ? [{ value, lastDigits: result.nmid.slice(-4) }] : [];
      });
      setQrCandidates(candidates);
      if (candidates.length === 1) setSelectedQr(candidates[0].value);
      if (!candidates.length) setQrError(codes.length
        ? 'QRIS dengan identitas merchant yang didukung tidak ditemukan. Coba gambar QRIS lain.'
        : 'Kode QR tidak terbaca. Coba foto atau screenshot yang lebih jelas.');
    } catch (cause) {
      setQrError(cause instanceof Error ? cause.message : 'Gambar tidak dapat dibaca. Coba berkas lain.');
    } finally { setReadingQr(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || readingQr || (type === 'QRIS' && qrCandidates.length > 1 && !selectedQr)) return;
    const fields = formFields(event.currentTarget, type);
    setPending(true); setError(''); setNotice(''); setFieldErrors({});
    try {
      if (report) {
        await reportRequest('/reports/' + report.id, writeReport('PATCH', { expectedVersion: report.version, fields }));
        await refresh();
        setDirty(false);
        selectTargetType('');
        setNotice('Perubahan tersimpan.');
      } else {
        const created = await reportRequest<ReportView>('/reports', writeReport('POST', fields));
        router.replace('/laporan/' + created.id);
      }
    } catch (cause) { failed(cause); }
    finally { setPending(false); }
  }

  async function submit() {
    if (!report || pending || dirty || !accepted || (turnstileSiteKey && !turnstileToken)) return;
    setPending(true); setError(''); setNotice(''); setFieldErrors({});
    const body = { expectedVersion: report.version, agreementVersion: reference.agreement.version, response: response.trim() || undefined };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    try {
      await reportRequest('/reports/' + report.id + '/submit', writeReport('POST', {
        ...body, turnstile: turnstileToken || undefined,
      }, attempt.current.key));
      await refresh();
      setAccepted(false);
      setResponse('');
      setNotice('Laporan dikirim untuk ditinjau.');
    } catch (cause) { failed(cause); }
    finally { setPending(false); setTurnstileToken(''); setTurnstileWidget(widget => widget + 1); }
  }

  async function withdraw(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || pending || !reason.trim()) return;
    setPending(true); setError(''); setNotice('');
    try {
      await reportRequest('/reports/' + report.id + '/withdraw', writeReport('POST', { expectedVersion: report.version, reason }));
      await refresh();
      setReason('');
      setNotice('Laporan ditarik.');
    } catch (cause) { failed(cause); }
    finally { setPending(false); }
  }

  function field(name: string, label: string, render: (props: {
    id: string; 'aria-invalid': boolean; 'aria-describedby'?: string;
  }) => React.ReactNode) {
    const error = fieldErrors[name];
    const inputId = 'report-' + name;
    return (
      <Field data-invalid={Boolean(error)} className="min-w-0 gap-1.5">
        <FieldLabel id={inputId + '-label'} htmlFor={inputId}>{label}</FieldLabel>
        {render({ id: inputId, 'aria-invalid': Boolean(error), 'aria-describedby': error ? inputId + '-error' : undefined })}
        {error && <FieldError id={inputId + '-error'}>{error}</FieldError>}
      </Field>
    );
  }

  const editable = !report || ['DRAFT', 'NEEDS_EVIDENCE', 'APPROVED'].includes(report.state);
  const fields = report?.fields;
  const selectedDate = occurredOn ? parseISO(occurredOn) : undefined;
  const catalog = type === 'BANK' ? providers?.banks : providers?.wallets;
  const formattedDate = report && new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(report.updatedAt));

  return (
    <>
      <Button asChild variant="ghost" className="-ml-2.5 mb-2 h-11 md:h-8" size="sm">
        <Link href="/laporan"><ArrowLeft aria-hidden="true" />Laporan saya</Link>
      </Button>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{id ? 'Detail laporan' : 'Buat laporan'}</h1>
          {report ? <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            Diperbarui {formattedDate}
          </p> : !id && <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Simpan kronologi sebagai draft privat. Bukti bisa ditambahkan setelah draft tersimpan.
          </p>}
        </div>
        {report && <Badge variant={report.state === 'DRAFT' ? 'outline' : 'secondary'} className="mt-1">{reportLabels[report.state]}</Badge>}
      </div>
      {error && <Alert variant="destructive" className="mb-4"><CircleAlert aria-hidden="true" /><AlertDescription>{error}</AlertDescription></Alert>}
      {report?.caseId && <Button asChild className="mb-4"><Link href={'/kasus/' + report.caseId}>Buka ruang kasus</Link></Button>}
      {notice && <Alert role="status" className="mb-4"><CheckCircle2 className="text-primary" aria-hidden="true" /><AlertDescription>{notice}</AlertDescription></Alert>}
      {loadError ? <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertDescription>{loadError} <Link href="/masuk" className="font-medium underline">Masuk</Link></AlertDescription>
      </Alert> : id && !report ? <div role="status" className="grid gap-3 sm:grid-cols-2">
        <span className="sr-only">Memuat laporan…</span><Skeleton className="h-40" /><Skeleton className="h-40" />
      </div> : (
        <div className={report ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]' : 'grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_16rem]'}>
          {!editable && fields ? <Card size="sm" className="gap-3">
            <CardHeader>
              <h2 className="flex items-center gap-2 text-base font-semibold"><FileText className="size-4 text-primary" aria-hidden="true" />Rincian laporan</h2>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Kronologi', fields.chronology],
                  ['Kategori', reference.categories.find(category => category.code === fields.category)?.label ?? fields.category],
                  ['Tanggal kejadian', fields.occurredOn && new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(fields.occurredOn))],
                  ['Hubungan dengan kejadian', fields.relationship && relations[fields.relationship]],
                  ['Tujuan pembayaran', fields.target && [fields.target.namespace, fields.target.masked].join(' ')],
                  ['Status kerugian', fields.loss && losses[fields.loss]],
                  ['Nominal', fields.amountMinor && fields.currency && [fields.currency, new Intl.NumberFormat('id-ID').format(Number(fields.amountMinor))].join(' ')],
                ].map(([label, value]) => value && <div key={label} className={label === 'Kronologi' ? 'border-b border-border pb-3 sm:col-span-2' : 'min-w-0'}>
                  <dt className="mb-1 text-sm text-muted-foreground">{label}</dt>
                  <dd className="wrap-break-word text-sm whitespace-pre-wrap">{value}</dd>
                </div>)}
              </dl>
            </CardContent>
          </Card> : <form className="min-w-0" onSubmit={save} onChange={() => setDirty(true)}>
            <Card size="sm" className="gap-0 pb-0">
              <FieldSet disabled={!editable || pending} className={report ? 'gap-0' : 'gap-0 lg:grid lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]'}>
                <section className="grid content-start gap-3.5 p-4 pt-0 sm:px-5">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <FileText className="size-4 text-primary" aria-hidden="true" />Rincian kejadian
                  </h2>
                  {field('chronology', 'Kronologi', props => <Textarea {...props} name="chronology" rows={3} maxLength={8000}
                    defaultValue={fields?.chronology} className="min-h-24 resize-y" />)}
                  <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                    {field('category', 'Kategori', props => <NativeSelect {...props} className="w-full" name="category" defaultValue={fields?.category ?? ''}>
                      <NativeSelectOption key="placeholder" value="">Pilih kategori</NativeSelectOption>
                      {reference.categories.map(category => <NativeSelectOption key={category.code} value={category.code}>{category.label}</NativeSelectOption>)}
                    </NativeSelect>)}
                    {field('occurredOn', 'Tanggal kejadian', props => <>
                      <input type="hidden" name="occurredOn" value={occurredOn ?? ''} />
                      <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                        <PopoverTrigger asChild>
                          <Button {...props} type="button" variant="outline" aria-labelledby={props.id + '-label ' + props.id + '-value'}
                            className="h-11 w-full justify-start font-normal aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:h-9">
                            <CalendarDays aria-hidden="true" />
                            <span id={props.id + '-value'} className={selectedDate ? undefined : 'text-muted-foreground'}>
                              {selectedDate ? format(selectedDate, 'd MMMM yyyy', { locale: indonesian }) : 'Pilih tanggal'}
                            </span>
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" aria-label="Pilih tanggal kejadian"
                          className="w-auto max-w-[calc(100vw-1rem)] gap-0 p-0 motion-reduce:animate-none">
                          <Calendar mode="single" required locale={indonesian} autoFocus selected={selectedDate} defaultMonth={selectedDate}
                            labels={{
                              labelNav: () => 'Navigasi kalender',
                              labelPrevious: () => 'Bulan sebelumnya',
                              labelNext: () => 'Bulan berikutnya',
                              labelDayButton: (date, { today, selected }) => [
                                today && 'Hari ini', format(date, 'EEEE, d MMMM yyyy', { locale: indonesian }), selected && 'Dipilih',
                              ].filter(Boolean).join(', '),
                            }} onSelect={selectDate} />
                          {selectedDate && <div className="border-t border-border p-2">
                            <Button type="button" variant="ghost" className="h-11 w-full md:h-8" onClick={() => selectDate()}>Hapus tanggal</Button>
                          </div>}
                        </PopoverContent>
                      </Popover>
                    </>)}
                  </div>
                  {field('relationship', 'Hubungan dengan kejadian', props => <NativeSelect {...props} className="w-full" name="relationship" defaultValue={fields?.relationship ?? ''}>
                    <NativeSelectOption key="placeholder" value="">Pilih hubungan</NativeSelectOption>
                    {Object.entries(relations).map(([code, label]) => <NativeSelectOption key={code} value={code}>{label}</NativeSelectOption>)}
                  </NativeSelect>)}
                </section>
                <section className={report ? 'grid content-start gap-3.5 border-t border-border p-4 sm:px-5'
                  : 'grid content-start gap-3.5 border-t border-border p-4 sm:px-5 lg:border-t-0 lg:border-l lg:pt-0'}>
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <Landmark className="size-4 text-primary" aria-hidden="true" />Tujuan pembayaran
                  </h2>
                  {fields?.target && <p className="wrap-break-word rounded-md bg-muted px-3 py-2 text-sm font-medium">
                    {fields.target.namespace} {fields.target.masked}
                  </p>}
                  {editable && <>
                    <div className={type === 'BANK' || type === 'WALLET' ? "grid min-w-0 gap-3 sm:grid-cols-2" : "grid min-w-0"}>
                      {field('target', 'Jenis tujuan', props => <NativeSelect {...props} className="w-full" value={type} disabled={readingQr} onChange={event => selectTargetType(event.target.value)}>
                        <NativeSelectOption key="placeholder" value="">{fields?.target ? 'Pertahankan tujuan tersimpan' : 'Pilih jenis tujuan'}</NativeSelectOption>
                        <NativeSelectOption value="BANK">Rekening</NativeSelectOption>
                        <NativeSelectOption value="WALLET">Dompet digital</NativeSelectOption>
                        <NativeSelectOption value="QRIS">QRIS</NativeSelectOption>
                      </NativeSelect>)}
                      {type && type !== 'QRIS' && field('provider', 'Penyedia', props => <NativeSelect {...props} className="w-full" name="provider" key={type}>
                        <NativeSelectOption key="placeholder" value="">Pilih penyedia</NativeSelectOption>
                        {catalog?.map(item => <NativeSelectOption key={item.code} value={item.code}>{item.label}</NativeSelectOption>)}
                      </NativeSelect>)}
                    </div>
                    {type === 'QRIS' ? <Field className="gap-1.5">
                      <Button type="button" variant="outline" className="h-11 justify-start md:h-9" disabled={readingQr}
                        aria-describedby="report-qris-help" onClick={() => qrFile.current?.click()}>
                        <Upload aria-hidden="true" />{readingQr ? 'Membaca QRIS…' : 'Pilih gambar QRIS'}
                      </Button>
                      <Input ref={qrFile} type="file" className="hidden" accept={qrImageTypes.join(',')} onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = '';
                        if (file) void readQris(file);
                      }} />
                      <input type="hidden" name="targetValue" value={selectedQr} />
                      <FieldDescription id="report-qris-help">Pilih foto atau screenshot JPG, PNG, atau WEBP hingga 8 MiB. Gambar dibaca di perangkatmu.</FieldDescription>
                      {qrError && <FieldError>{qrError}</FieldError>}
                      {qrCandidates.length > 1 && <>
                        <FieldLabel htmlFor="report-qris-choice">Pilih QRIS yang ingin dilaporkan</FieldLabel>
                        <NativeSelect id="report-qris-choice" className="w-full" value={qrCandidates.findIndex(candidate => candidate.value === selectedQr)}
                          onChange={event => setSelectedQr(qrCandidates[Number(event.target.value)]?.value ?? '')}>
                          <NativeSelectOption key="placeholder" value={-1}>Pilih salah satu kode</NativeSelectOption>
                          {qrCandidates.map((candidate, index) => <NativeSelectOption key={candidate.value} value={index}>
                            QRIS {index + 1} · ••••{candidate.lastDigits}
                          </NativeSelectOption>)}
                        </NativeSelect>
                      </>}
                      {selectedQr && <p role="status" className="flex items-center gap-2 text-sm text-primary">
                        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />QRIS siap digunakan sebagai tujuan laporan.
                      </p>}
                    </Field> : type && field('targetValue', 'Nomor tujuan', props =>
                      <Input {...props} name="targetValue" inputMode="tel" maxLength={32} autoComplete="off" />)}
                    {fields?.target && !type && <Field orientation="horizontal" className="gap-2.5">
                      <Checkbox id="report-remove-target" name="removeTarget" onCheckedChange={() => setDirty(true)} />
                      <FieldLabel htmlFor="report-remove-target" className="min-h-7 cursor-pointer font-normal">Hapus tujuan dari draft</FieldLabel>
                    </Field>}
                  </>}
                  <div className="grid min-w-0 gap-3.5 border-t border-border pt-3.5">
                    {field('loss', 'Status kerugian', props => <NativeSelect {...props} className="w-full" name="loss" value={loss ?? ''}
                      onChange={event => setLoss((event.target.value || undefined) as ReportFields['loss'])}>
                      <NativeSelectOption key="placeholder" value="">Pilih status kerugian</NativeSelectOption>
                      {Object.entries(losses).map(([code, label]) => <NativeSelectOption key={code} value={code}>{label}</NativeSelectOption>)}
                    </NativeSelect>)}
                    {loss === 'KNOWN_AMOUNT' && <div className="grid min-w-0 gap-3 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,.6fr)]">
                      {field('amountMinor', 'Nominal', props => <Input {...props} name="amountMinor" inputMode="numeric" pattern="[0-9]{1,15}" maxLength={15}
                        defaultValue={fields?.amountMinor} />)}
                      {field('currency', 'Mata uang', props => <NativeSelect {...props} className="w-full" name="currency" defaultValue={fields?.currency ?? ''}>
                        <NativeSelectOption key="placeholder" value="">Pilih mata uang</NativeSelectOption>
                        {['IDR', 'USD', 'SGD', 'MYR'].map(currency => <NativeSelectOption key={currency}>{currency}</NativeSelectOption>)}
                      </NativeSelect>)}
                    </div>}
                  </div>
                </section>
              </FieldSet>
              {editable && <CardFooter className="justify-end border-t border-border bg-muted/35 pb-3 sm:px-5">
                <Button type="submit" className="h-11 w-full sm:w-auto md:h-9"
                  disabled={pending || readingQr || (type === 'QRIS' && qrCandidates.length > 1 && !selectedQr)}>
                  <Save aria-hidden="true" />{id ? 'Simpan perubahan' : 'Simpan draft'}
                </Button>
              </CardFooter>}
            </Card>
          </form>}
          {!report && <aside className="space-y-3 rounded-lg border bg-card p-4 xl:sticky xl:top-5"><h2 className="font-semibold">Checklist pengiriman</h2><ul className="divide-y text-sm">{[['Tanggal kejadian',!!occurredOn],['Jenis tujuan pembayaran',!!type],['Status kerugian',!!loss]].map(([label,done]) => <li key={String(label)} className="flex justify-between gap-2 py-2"><span>{label}</span><span className={done?'text-primary':'text-muted-foreground'}>{done?'Terisi':'Belum diisi'}</span></li>)}</ul><p className="text-xs text-muted-foreground">Setelah draft tersimpan, lampirkan bukti untuk mengirim laporan.</p></aside>}
          {report && <div className="grid min-w-0 content-start gap-4">
            <EvidencePanel reportId={report.id} items={report.evidence ?? []}
              editable={editable || report.state === 'PENDING_REVIEW'} refresh={refresh} />
            {editable && <Card size="sm" className="gap-3">
              <CardHeader><h2 className="text-base font-semibold">Kirim untuk ditinjau</h2></CardHeader>
              <CardContent>
                {dirty && <FieldDescription>Simpan perubahan sebelum mengirim.</FieldDescription>}
                {fieldErrors.evidence && <FieldError>{fieldErrors.evidence}</FieldError>}
                {report.reviewRequest && <p className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">{report.reviewRequest}</p>}
                {report.state === 'NEEDS_EVIDENCE' && field('response', 'Tanggapan', props =>
                  <Textarea {...props} rows={3} maxLength={4000} value={response} onChange={event => setResponse(event.target.value)} />)}
                <Field orientation="horizontal" className="items-start gap-2.5 rounded-md bg-muted px-3 py-2.5">
                  <Checkbox id="report-agreement" className="mt-0.5" checked={accepted} onCheckedChange={value => setAccepted(value === true)} />
                  <FieldLabel htmlFor="report-agreement" className="min-h-7 cursor-pointer leading-relaxed font-normal">{reference.agreement.text}</FieldLabel>
                </Field>
                <Turnstile key={turnstileWidget} action="report_submit" onToken={setTurnstileToken} />
              </CardContent>
              <CardFooter>
                <Button type="button" className="h-11 w-full md:h-9" disabled={pending || dirty || !accepted || Boolean(turnstileSiteKey && !turnstileToken)} onClick={() => void submit()}>
                  <Send aria-hidden="true" />Kirim laporan
                </Button>
              </CardFooter>
            </Card>}
            {report.state !== 'DRAFT' && report.state !== 'RETRACTED' && <Card size="sm" className="gap-3">
              <CardHeader>
                <h2 className="text-base font-semibold">Tarik laporan</h2>
                <CardDescription>Laporan yang ditarik berhenti ditinjau.</CardDescription>
              </CardHeader>
              <form className="grid gap-3" onSubmit={withdraw}>
                <CardContent>
                  {field('reason', 'Alasan penarikan', props => <Textarea {...props} rows={2} required maxLength={1000} value={reason}
                    onChange={event => setReason(event.target.value)} />)}
                </CardContent>
                <CardFooter>
                  <Button type="submit" variant="destructive" className="h-11 w-full md:h-9" disabled={pending || !reason.trim()}>Tarik laporan</Button>
                </CardFooter>
              </form>
            </Card>}
          </div>}
        </div>
      )}
    </>
  );
}
