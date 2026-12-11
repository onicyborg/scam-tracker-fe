'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { evidenceLimit, evidenceMime } from '@/contracts/reports-v1';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { reportRequest, writeReport } from '@/components/reports/api';
import { displayDate, OperationField, OperationState, operationError, useOperation } from './shared';
import { Turnstile, turnstileSiteKey } from './turnstile';
import { EvidenceReview } from './moderation';

const states: Record<string, string> = { OPEN: 'Dalam pemeriksaan', AWAITING_REPORTER: 'Menunggu reporter',
  AWAITING_CLAIMANT: 'Menunggu pemohon', RESOLVED: 'Selesai' };
const decisions = { REQUEST_REPORTER: 'Minta tanggapan reporter', REQUEST_CLAIMANT: 'Minta keterangan pemohon',
  RESTRICT: 'Batasi publikasi', RESTORE: 'Pulihkan publikasi', DISMISS: 'Selesaikan tanpa koreksi publikasi',
  UPHOLD_OWNERSHIP: 'Terima klaim kepemilikan' };
type Entry = { id: string; state: string; version: number; createdAt?: string };
type Detail = Entry & { role?: 'CLAIMANT' | 'REPORTER'; reason?: string; relationship?: string; deadline?: string; reportId?: string;
  publication?: string; summary?: string; sharedCopy?: boolean;
  evidence?: {id: string; status: string; mime: string; party?: string; redaction?: string; redactionState?: string}[];
  responses: { party?: string; content: string; createdAt: string }[] };

export function DisputeStart({ initialPublication }: { initialPublication?: string }) {
  const router = useRouter();
  const [publication, setPublication] = useState(initialPublication ?? '');
  const [turnstile, setTurnstile] = useState('');
  const [widget, setWidget] = useState(0);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const { data, refresh } = useOperation<Entry[]>('/disputes');

  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get('token');
    if (!token) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    void reportRequest<{publication: string}>('/dispute-access/exchange', writeReport('POST', { token })).then(result => {
      setPublication(result.publication); setMessage('Email terverifikasi untuk publikasi ini.'); void refresh();
    }).catch(cause => setMessage(operationError(cause)));
  }, [refresh]);

  async function send(event: FormEvent<HTMLFormElement>, challenge: boolean) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setMessage('');
    const values = new FormData(event.currentTarget);
    const body = challenge ? { email: values.get('email'), publication, turnstile: turnstile || undefined }
      : { publication, relationship: values.get('relationship'), reason: values.get('reason') };
    try {
      const result = await reportRequest<{id?: string}>(challenge ? '/dispute-access/challenges' : '/disputes', writeReport('POST', body));
      if (result.id) router.push('/sanggah/' + result.id);
      else setMessage('Jika referensi valid, tautan masuk akan dikirim ke emailmu.');
    } catch (error) { setMessage(operationError(error)); }
    finally {
      setPending(false);
      if (challenge) { setTurnstile(''); setWidget(version => version + 1); }
    }
  }

  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Sanggah publikasi</h1>
    <OperationField id="publication" label="Referensi publikasi">
      <Input id="publication" value={publication} onChange={event => setPublication(event.target.value)} />
    </OperationField>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card size="sm"><CardHeader><h2 className="text-base font-semibold">Pengajuan</h2></CardHeader><CardContent>
        <form className="grid gap-3" onSubmit={event => void send(event, false)}>
          <OperationField id="relationship" label="Hubungan dengan publikasi"><NativeSelect id="relationship" name="relationship" className="w-full">
            <NativeSelectOption value="OWNER">Pemilik tujuan pembayaran</NativeSelectOption>
            <NativeSelectOption value="REPRESENTATIVE">Perwakilan</NativeSelectOption>
            <NativeSelectOption value="OTHER">Pihak terkait lainnya</NativeSelectOption>
          </NativeSelect></OperationField>
          <OperationField id="dispute-reason" label="Alasan sanggahan"><Textarea id="dispute-reason" name="reason" maxLength={2000} required /></OperationField>
          <Button className="w-fit" disabled={pending || !publication}>Ajukan sanggahan</Button>
        </form>
      </CardContent></Card>
      <Card size="sm"><CardHeader><h2 className="text-base font-semibold">Akses lewat email</h2></CardHeader><CardContent>
        <form className="grid gap-3" onSubmit={event => void send(event, true)}>
          <OperationField id="dispute-email" label="Email pemohon"><Input id="dispute-email" name="email" type="email" required autoComplete="email" /></OperationField>
          <Turnstile key={widget} action="dispute_access" onToken={setTurnstile} />
          <Button variant="outline" className="w-fit" disabled={pending || !publication || Boolean(turnstileSiteKey && !turnstile)}>Kirim tautan akses</Button>
        </form>
      </CardContent></Card>
    </div>
    {message && <Alert role="status"><AlertDescription>{message}</AlertDescription></Alert>}
    {Boolean(data?.length) && <Card size="sm"><CardHeader><h2 className="text-base font-semibold">Pengajuan saya</h2></CardHeader><CardContent>
      {data?.map(item => <Link className="text-sm font-medium text-primary underline" href={'/sanggah/' + item.id} key={item.id}>
        {states[item.state]} · {item.createdAt && displayDate(item.createdAt)}
      </Link>)}
    </CardContent></Card>}
  </div>;
}

export function DisputeQueue() {
  const [state, setState] = useState('OPEN');
  const [cursor, setCursor] = useState('');
  const { data, error } = useOperation<{items: Entry[]; nextCursor: string | null}>('/admin/disputes?state=' + state + (cursor ? '&cursor=' + cursor : ''));
  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Antrean sanggahan</h1>
    <OperationField id="dispute-filter" label="Status"><NativeSelect id="dispute-filter" value={state} onChange={event => { setState(event.target.value); setCursor(''); }}>
      {Object.entries(states).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
    </NativeSelect></OperationField>
    <OperationState loading={!data && !error} error={error} />
    {data && <Card size="sm"><CardContent>{data.items.length ? <ul className="divide-y">
      {data.items.map(item => <li key={item.id}><Link className="flex flex-wrap justify-between gap-2 px-1 py-3 text-sm hover:text-primary"
        href={'/admin/sanggahan/' + item.id}><span>Sanggahan {item.id.slice(0, 8)}</span><span>{item.createdAt && displayDate(item.createdAt)}</span></Link></li>)}
    </ul> : <p>Tidak ada sanggahan dengan status ini.</p>}</CardContent></Card>}
    <div className="flex gap-2">
      {cursor && <Button type="button" variant="outline" onClick={() => setCursor('')}>Halaman pertama</Button>}
      {data?.nextCursor && <Button type="button" variant="outline" onClick={() => setCursor(data.nextCursor ?? '')}>Berikutnya</Button>}
    </div>
  </div>;
}

export function DisputeDetails({ id, staff = false }: { id: string; staff?: boolean }) {
  const path = (staff ? '/admin/disputes/' : '/disputes/') + id;
  const { data, refresh, error } = useOperation<Detail>(path);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState('REQUEST_REPORTER');
  const [download, setDownload] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const scanning = (data?.evidence ?? []).some(item => item.status === 'QUEUED');
  useEffect(() => {
    if (!scanning) return;
    const timer = window.setInterval(() => { void refresh(); }, 2500);
    return () => window.clearInterval(timer);
  }, [refresh, scanning]);
  async function upload(image: File) {
    if (!evidenceMime.some(mime => image.type === mime) || !image.size || image.size > evidenceLimit(image.type)) {
      setStatus('Pilih JPG, PNG atau WEBP hingga 10 MiB, atau PDF hingga 20 MiB.'); return;
    }
    setBusy(true); setStatus('Mengunggah bukti…');
    try {
      const intent = await reportRequest<{id: string}>(path + '/evidence', writeReport('POST', { mime: image.type, size: image.size }));
      await reportRequest(path + '/evidence/' + intent.id, { method: 'PUT', headers: { 'Content-Type': image.type }, body: image });
      await refresh(); setStatus('Bukti diterima untuk dipindai.');
    } catch (cause) { setStatus(operationError(cause)); }
    finally { setBusy(false); }
  }
  async function respond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || busy) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const values = Object.fromEntries([...form].filter(([key, value]) => key !== 'ownershipEvidence' || value));
    setBusy(true); setStatus('');
    try {
      await reportRequest(path + (staff ? '/decision' : '/responses'), writeReport('POST', { expectedVersion: data.version, ...values,
        ...(form.has('sharedCopy') ? { sharedCopy: form.get('sharedCopy') || null } : {}) }));
      element.reset(); await refresh(); setStatus('Tersimpan.');
    } catch (cause) { setStatus(operationError(cause)); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Detail sanggahan</h1>
    <OperationState loading={!data && !error} error={error} />
    {data && <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card size="sm"><CardHeader><h2 className="text-base font-semibold">Status pengajuan</h2><span><Badge>{states[data.state]}</Badge></span></CardHeader>
        <CardContent>
          {data.reportId && <Link href={'/admin/laporan/' + data.reportId} className="w-fit text-sm text-primary underline">Buka laporan asal</Link>}
          {data.publication && <p>Status publikasi {data.publication}</p>}
          {data.deadline && <p>Tenggat reporter {displayDate(data.deadline)}</p>}
          {(data.reason || data.summary) && <p className="wrap-break-word whitespace-pre-wrap">{data.reason || data.summary}</p>}
          {!staff && data.sharedCopy && <Button type="button" variant="outline" className="w-fit" onClick={() => void reportRequest<{url: string}>(path + '/shared-copy')
            .then(result => setDownload(result.url)).catch(cause => setStatus(operationError(cause)))}>Siapkan salinan untuk saya</Button>}
          {download && <a href={download} rel="noreferrer" className="w-fit text-primary underline">Unduh salinan tersamar</a>}
          {!staff && data.state !== 'RESOLVED' && (data.role === 'CLAIMANT' || data.deadline) && <>
            <Button type="button" variant="outline" className="w-fit" disabled={busy} onClick={() => file.current?.click()}>Tambah bukti privat</Button>
            <Input ref={file} type="file" className="hidden" accept={evidenceMime.join(',')} onChange={event => {
              const picked = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (picked) void upload(picked);
            }} />
          </>}
          {!staff && data.evidence?.map((item, index) => <p key={item.id} className="text-sm">Bukti {index + 1} · {({ AWAITING_UPLOAD: 'Menunggu unggahan',
            QUEUED: 'Dipindai', CLEAN: 'Lolos pemindaian', FAILED: 'Pemindaian gagal', REJECTED: 'Ditolak' } as Record<string, string>)[item.status]}</p>)}
          {staff && [...new Set(data.evidence?.map(item => item.id))].map(id => {
            const items = data.evidence!.filter(item => item.id === id);
            const proof = items[0];
            return <EvidenceReview key={id} proof={{ ...proof, redactions: items.flatMap(item => item.redaction && item.redactionState
              ? [{ id: item.redaction, status: item.redactionState }] : []) }} refresh={refresh} />;
          })}
          {data.responses.map((item, index) => <div key={index} className="border-t pt-2">
            <p className="text-xs text-muted-foreground">{item.party ? item.party + ' · ' : ''}{displayDate(item.createdAt)}</p>
            <p className="mt-1 wrap-break-word whitespace-pre-wrap">{item.content}</p>
          </div>)}
        </CardContent>
      </Card>
      {(data.state !== 'RESOLVED' && (staff || data.role === 'CLAIMANT' || data.deadline)) && <Card size="sm">
        <CardHeader><h2 className="text-base font-semibold">{staff ? 'Keputusan moderator' : 'Tanggapan'}</h2></CardHeader>
        <CardContent><form className="grid gap-3" onSubmit={respond}>
          {staff ? <>
            <OperationField id="dispute-decision" label="Tindakan"><NativeSelect id="dispute-decision" name="decision" className="w-full"
              value={decision} onChange={event => setDecision(event.target.value)}>
              {Object.entries(decisions).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect></OperationField>
            {decision === 'UPHOLD_OWNERSHIP' && <OperationField id="ownership-evidence" label="Bukti hubungan pemohon">
              <NativeSelect id="ownership-evidence" name="ownershipEvidence" className="w-full" required>
                <NativeSelectOption key="none" value="">Pilih bukti yang sudah dinilai</NativeSelectOption>
                {[...new Set(data.evidence?.filter(item => item.party === 'CLAIMANT' && item.status === 'CLEAN').map(item => item.id))].map((id, index) =>
                  <NativeSelectOption key={id} value={id}>Bukti pemohon {index + 1}</NativeSelectOption>)}
              </NativeSelect>
            </OperationField>}
            {(decision === 'REQUEST_REPORTER' || decision === 'REQUEST_CLAIMANT') && <OperationField id="shared-copy" label="Salinan tersamar untuk penerima">
              <NativeSelect id="shared-copy" name="sharedCopy" className="w-full">
                <NativeSelectOption key="none" value="">Tanpa salinan</NativeSelectOption>
                {data.evidence?.filter(item => item.redactionState === 'READY' && item.party === (decision === 'REQUEST_REPORTER' ? 'CLAIMANT' : 'REPORTER'))
                  .map((item, index) => <NativeSelectOption key={item.redaction} value={item.redaction}>Salinan {index + 1}</NativeSelectOption>)}
              </NativeSelect>
            </OperationField>}
            {Object.entries({ reason: 'Alasan internal', claimantSummary: 'Ringkasan untuk pemohon', reporterSummary: 'Ringkasan untuk reporter' }).map(([name, label]) =>
              <OperationField key={name} id={name} label={label}><Textarea id={name} name={name} required maxLength={name === 'reason' ? 2000 : 1000} /></OperationField>)}
          </> : <OperationField id="dispute-response" label="Isi tanggapan"><Textarea id="dispute-response" name="content" required maxLength={2000} /></OperationField>}
          <Button className="w-fit" disabled={busy}>Simpan</Button>
        </form></CardContent>
      </Card>}
    </div>}
    {status && <Alert role="status"><AlertDescription>{status}</AlertDescription></Alert>}
  </div>;
}
