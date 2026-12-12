'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, FileText, ShieldCheck } from 'lucide-react';
import type { ReviewDecision, StaffReport } from '@/contracts/operations-v1';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { ReportRequestError, reportLabels, reportRequest, writeReport } from '@/components/reports/api';
import { displayDate, OperationField, OperationState, operationError, useOperation } from './shared';

const decisions: Record<ReviewDecision, string> = {
  APPROVE: 'Setujui publikasi', REQUEST_EVIDENCE: 'Minta bukti tambahan', REJECT: 'Tolak laporan',
  RESTRICT: 'Batasi publikasi', RESTORE: 'Pulihkan publikasi',
};

export function ReviewQueue() {
  const [state, setState] = useState('PENDING_REVIEW');
  const [cursor, setCursor] = useState('');
  const { data, error } = useOperation<{items: StaffReport[]; nextCursor: string | null}>('/admin/reports?state=' + state + (cursor ? '&cursor=' + cursor : ''));
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight">Antrean laporan</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tinjau bukti dan tentukan status publikasi.</p></div>
      <OperationField id="queue-state" label="Status">
        <NativeSelect id="queue-state" value={state} onChange={event => { setState(event.target.value); setCursor(''); }}>
          {(['PENDING_REVIEW', 'NEEDS_EVIDENCE', 'APPROVED', 'REJECTED'] as const).map(key =>
            <NativeSelectOption key={key} value={key}>{reportLabels[key]}</NativeSelectOption>)}
        </NativeSelect>
      </OperationField>
    </div>
    <OperationState loading={!data && !error} error={error} />
    {data && <Card size="sm" className="gap-0 py-0">
      {!data.items.length ? <p className="p-4 text-sm text-muted-foreground">Tidak ada laporan dengan status ini.</p>
        : <ul className="divide-y">{data.items.map(item => <li key={item.id}>
          <Link href={'/admin/laporan/' + item.id} className="grid gap-1 px-4 py-3 hover:bg-muted focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_auto]">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-primary" /><span className="truncate">{item.fields.chronology}</span>
            </span>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">{displayDate(item.updatedAt)}<ArrowUpRight aria-hidden="true" className="size-4" /></span>
          </Link>
        </li>)}</ul>}
    </Card>}
    <div className="flex gap-2">
      {cursor && <Button type="button" variant="outline" onClick={() => setCursor('')}>Halaman pertama</Button>}
      {data?.nextCursor && <Button type="button" variant="outline" onClick={() => setCursor(data.nextCursor ?? '')}>Berikutnya</Button>}
    </div>
  </div>;
}

export function EvidenceReview({ proof, refresh }: { proof: NonNullable<StaffReport['proofs']>[number]; refresh: () => Promise<void> }) {
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [originalReason, setOriginalReason] = useState('');
  const path = '/admin/evidence/' + proof.id;
  async function run(action: () => Promise<void>) {
    setMessage(''); setPending(true);
    try { await action(); } catch (error) { setMessage(operationError(error)); }
    finally { setPending(false); }
  }
  return <div className="grid min-w-0 gap-3 border-t pt-3">
    <span className="text-sm font-medium">{proof.mime === 'application/pdf' ? 'Dokumen PDF' : 'Gambar'} <Badge variant="outline">{proof.status}</Badge></span>
    {proof.status === 'CLEAN' && <div className="flex flex-wrap items-end gap-2">
      <OperationField id={proof.id + '-original-reason'} label="Alasan membuka bukti asli">
        <Input id={proof.id + '-original-reason'} value={originalReason} onChange={event => setOriginalReason(event.target.value)} maxLength={1000} />
      </OperationField>
      <Button type="button" variant="outline" disabled={pending || !originalReason.trim()} onClick={() => void run(async () => {
        const data = await reportRequest<{url: string}>(path + '/original', writeReport('POST', { reason: originalReason }));
        setPreview(data.url);
      })}>Siapkan bukti asli</Button>
    </div>}
    {proof.status === 'CLEAN' && proof.mime !== 'application/pdf' && <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => void run(async () => {
          const data = await reportRequest<{ url: string }>(path + '/preview'); setPreview(data.url);
        })}>Buka pratinjau privat</Button>
        {proof.redactions.map((redaction, index) => <Button key={redaction.id} type="button" variant="ghost" disabled={pending} onClick={() => void run(async () => {
          const data = await reportRequest<{ status: string; url?: string }>(path + '/redactions/' + redaction.id);
          if (data.url) setPreview(data.url); else setMessage('Status redaksi ' + data.status);
          await refresh();
        })}>Redaksi {index + 1} · {redaction.status}</Button>)}
      </div>
      <form className="grid gap-2" onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const rectangle = { left: Number(values.get('left')), top: Number(values.get('top')),
          width: Number(values.get('width')), height: Number(values.get('height')) };
        void run(async () => {
          await reportRequest(path + '/redactions', writeReport('POST', { rectangles: [rectangle] }));
          await refresh(); setMessage('Salinan redaksi sedang diproses.');
        });
      }}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries({ left: 'Kiri', top: 'Atas', width: 'Lebar', height: 'Tinggi' }).map(([name, label]) => (
            <OperationField key={name} id={proof.id + name} label={label}>
              <Input id={proof.id + name} name={name} type="number" min={name === 'left' || name === 'top' ? 0 : 1} max={1600} required inputMode="numeric" />
            </OperationField>))}
        </div>
        <Button type="submit" variant="secondary" disabled={pending} className="w-fit">Buat redaksi (piksel)</Button>
      </form>
    </>}
    {preview && <a href={preview} target="_blank" rel="noreferrer" className="w-fit text-sm font-medium text-primary underline">Buka tautan bukti privat</a>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;
}

export function ReviewDetails({ id }: { id: string }) {
  const path = '/admin/reports/' + id;
  const { data, error, refresh } = useOperation<StaffReport & { caseId?: string; publicPreview: string; discussion?: {id:string; alias:string; body:string}[] }>(path);
  const [choice, setChoice] = useState<ReviewDecision>('REQUEST_EVIDENCE');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const available = data?.state === 'PENDING_REVIEW' ? ['REQUEST_EVIDENCE', 'APPROVE', 'REJECT'] as const
    : data?.publication?.state === 'APPROVED' ? ['RESTRICT'] as const : data?.publication?.state === 'RESTRICTED' ? ['RESTORE'] as const : [];
  const decision = available.some(value => value === choice) ? choice : available[0];

  function errorProps(name: string) {
    return fieldErrors[name] ? { 'aria-invalid': true, 'aria-describedby': 'review-error-' + name } : {};
  }

  function fieldError(name: string) {
    return fieldErrors[name] && <FieldError id={'review-error-' + name}>{fieldErrors[name]}</FieldError>;
  }

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !decision || pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true); setMessage(''); setFieldErrors({});
    const optional = (key: string) => String(form.get(key) ?? '').trim() || undefined;
    const checklist = decision === 'APPROVE' ? {
      targetEvidence: form.getAll('targetEvidence'), fraudEvidence: form.getAll('fraudEvidence'),
      redactions: form.getAll('redactions').filter(Boolean), redactionChecked: form.has('redactionChecked'),
      sourceGroup: optional('sourceGroup'), sourceRationale: optional('sourceRationale'),
      officialReference: optional('officialReference'), officialScope: optional('officialScope'),
    } : undefined;
    try {
      await reportRequest(path + '/review', writeReport('POST', { expectedVersion: data.version, decision, reason: optional('reason'), checklist }));
      await refresh(); setMessage('Keputusan tersimpan.');
    } catch (cause) {
      const issues = cause instanceof ReportRequestError ? cause.data.fieldErrors : undefined;
      if (issues && Object.keys(issues).length) setFieldErrors(issues);
      else setMessage(operationError(cause));
    }
    finally { setPending(false); }
  }

  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Tinjau laporan</h1>
    <OperationState loading={!data && !error} error={error} />
    {data?.caseId && <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-medium">Usulkan penggabungan kasus</summary>
      <p className="mt-2 text-sm">ID kasus ini · {data.caseId}</p>
      <form className="mt-3 grid gap-3" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        setPending(true);
        try {
          await reportRequest('/admin/case-merges',writeReport('POST',{first:data.caseId,second:fields.get('second'),reason:fields.get('reason')}));
          form.reset(); setMessage('Usulan tersedia di menu Anggota untuk kedua pemilik kasus.');
        } catch (cause) { setMessage(operationError(cause)); }
        finally { setPending(false); }
      }}>
        <OperationField id="merge-case" label="ID kasus kedua"><Input name="second" id="merge-case" required/></OperationField>
        <OperationField id="merge-reason" label="Alasan keterkaitan"><Textarea name="reason" id="merge-reason" maxLength={1000} required/></OperationField>
        <Button type="submit" disabled={pending}>Ajukan ke kedua pemilik</Button>
      </form>
    </details>}
    {data && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card size="sm"><CardHeader><h2 className="text-base font-semibold">Kronologi dan bukti</h2>
        <span><Badge variant="secondary">{reportLabels[data.state]}</Badge></span></CardHeader>
        <CardContent>
          <p className="wrap-break-word whitespace-pre-wrap">{data.fields.chronology}</p>
          {data.fields.target && <p className="text-sm text-muted-foreground">{data.fields.target.type} · {data.fields.target.masked}</p>}
          {!!data.discussion?.length && <details className="my-3 rounded-lg border p-3"><summary className="cursor-pointer font-medium">Diskusi pendukung ({data.discussion.length} pesan terakhir)</summary>
            <ul className="divide-y">{data.discussion.map(post=><li key={post.id} className="py-2"><b>{post.alias}</b><p className="whitespace-pre-wrap break-words">{post.body}</p></li>)}</ul></details>}
          {data.proofs?.map(proof => <EvidenceReview key={proof.id} proof={proof} refresh={refresh} />)}
        </CardContent>
      </Card>
      <Card size="sm"><CardHeader><h2 className="flex items-center gap-2 text-base font-semibold"><ShieldCheck aria-hidden="true" className="size-4 text-primary" />Keputusan</h2></CardHeader>
        <CardContent>
          {decision && <form className="grid gap-3" noValidate onSubmit={review}>
            <OperationField id="decision" label="Tindakan"><NativeSelect id="decision" value={decision} className="w-full" onChange={event => {
              setChoice(event.target.value as ReviewDecision); setFieldErrors({}); setMessage('');
            }}>
              {available.map(item => <NativeSelectOption key={item} value={item}>{decisions[item]}</NativeSelectOption>)}
            </NativeSelect></OperationField>
            {decision === 'APPROVE' && <>
              <p className="rounded-md bg-muted p-3 text-sm">{data.publicPreview}</p>
              {fieldError('checklist.targetEvidence')}
              {fieldError('checklist.fraudEvidence')}
              {fieldError('checklist.redactions')}
              {data.proofs?.filter(proof => proof.status === 'CLEAN').map((proof, index) => <fieldset key={proof.id} className="grid gap-2 border-t pt-2">
                <legend className="text-sm font-semibold">Bukti {index + 1} · {proof.mime === 'application/pdf' ? 'PDF' : 'Gambar'}</legend>
                {[['targetEvidence', 'Mengaitkan tujuan pembayaran'], ['fraudEvidence', 'Mendukung dugaan penipuan']].map(([name, label]) => <Field key={name} orientation="horizontal">
                  <Checkbox id={proof.id + name} name={name} value={proof.id} {...errorProps('checklist.' + name)} />
                  <FieldLabel htmlFor={proof.id + name}>{label}</FieldLabel>
                </Field>)}
                {proof.mime !== 'application/pdf' && <NativeSelect className="w-full" name="redactions" aria-label={'Salinan redaksi bukti ' + (index + 1)}
                  {...errorProps('checklist.redactions.' + proof.id)}>
                  <NativeSelectOption key="none" value="">Pilih salinan redaksi</NativeSelectOption>
                  {proof.redactions.filter(item => item.status === 'READY').map((item, index) =>
                    <NativeSelectOption key={item.id} value={item.id}>Salinan {index + 1}</NativeSelectOption>)}
                </NativeSelect>}
                {fieldError('checklist.redactions.' + proof.id)}
              </fieldset>)}
              <Field orientation="horizontal"><Checkbox id="redaction-checked" name="redactionChecked" value="yes"
                {...errorProps('checklist.redactionChecked')} />
                <FieldLabel htmlFor="redaction-checked">Saya sudah memeriksa redaksi dan ringkasan publik</FieldLabel></Field>
              {fieldError('checklist.redactionChecked')}
              <OperationField id="source-group" label="Kode kelompok sumber">
                <Input id="source-group" name="sourceGroup" required maxLength={100} {...errorProps('checklist.sourceGroup')} />
                {fieldError('checklist.sourceGroup')}
              </OperationField>
              <OperationField id="source-basis" label="Asal informasi dan alasan pengelompokan">
                <Textarea id="source-basis" name="sourceRationale" required maxLength={2000} {...errorProps('checklist.sourceRationale')} />
                {fieldError('checklist.sourceRationale')}
              </OperationField>
              <OperationField id="official-reference" label="Referensi resmi (opsional)">
                <Input id="official-reference" name="officialReference" type="url" {...errorProps('checklist.officialReference')} />
                {fieldError('checklist.officialReference')}
              </OperationField>
              <OperationField id="official-scope" label="Cakupan konfirmasi resmi (opsional)">
                <NativeSelect id="official-scope" name="officialScope" className="w-full" {...errorProps('checklist.officialScope')}>
                  <NativeSelectOption value="">Pilih cakupan</NativeSelectOption>
                  <NativeSelectOption value="PAYMENT_IDENTIFIER">Tujuan pembayaran</NativeSelectOption>
                  <NativeSelectOption value="REPORTED_INCIDENT">Kejadian yang dilaporkan</NativeSelectOption>
                </NativeSelect>
                {fieldError('checklist.officialScope')}
              </OperationField>
            </>}
            <OperationField id="review-reason" label={decision === 'REQUEST_EVIDENCE' ? 'Keterangan untuk reporter' : 'Alasan keputusan'}>
              <Textarea id="review-reason" name="reason" required maxLength={2000} {...errorProps('reason')} />
              {fieldError('reason')}
            </OperationField>
            <Button disabled={pending} className="w-fit">Simpan keputusan</Button>
          </form>}
          {message && <p role="status" className="text-sm">{message}</p>}
        </CardContent>
      </Card>
    </div>}
  </div>;
}
