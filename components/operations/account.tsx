'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { NoticeKind } from '@/contracts/operations-v1';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { reportRequest, writeReport } from '@/components/reports/api';
import { displayDate, OperationField, OperationState, operationError, useOperation } from './shared';

const names: Record<NoticeKind, string> = {
  REPORT_REVIEWED: 'Laporan telah ditinjau', REPORT_RESPONSE_REQUESTED: 'Moderator meminta tanggapan',
  DISPUTE_UPDATED: 'Status sanggahan diperbarui', PRIVACY_UPDATED: 'Permintaan privasi ditinjau', DRAFT_EXPIRING: 'Draft mendekati kedaluwarsa',
};
type Notification = { id: string; kind: NoticeKind; resource: string; deadline?: string; readAt?: string; createdAt: string };

export function Notifications() {
  const { data, error, refresh } = useOperation<Notification[]>('/notifications');
  const [message, setMessage] = useState('');
  function href(item: Notification) {
    if (item.kind === 'PRIVACY_UPDATED') return '/privasi/permintaan';
    if (item.kind === 'REPORT_RESPONSE_REQUESTED' || item.kind === 'DISPUTE_UPDATED') return '/sanggah/' + item.resource;
    return '/laporan/' + item.resource;
  }
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-3xl font-semibold tracking-tight">Notifikasi</h1>
      <Button asChild variant="outline"><Link href="/akun/preferensi">Preferensi</Link></Button>
    </div>
    <OperationState loading={!data && !error} error={error || message} />
    {data && <Card size="sm" className="py-0">
      {data.length ? <ul className="divide-y">{data.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <Link className="text-sm font-semibold text-primary underline-offset-4 hover:underline" href={href(item)}>{names[item.kind]}</Link>
          <p className="text-xs text-muted-foreground">{displayDate(item.createdAt)}{item.deadline && ' · Tenggat ' + displayDate(item.deadline)}</p>
        </div>
        {item.readAt ? <Badge variant="outline">Dibaca</Badge> : <Button type="button" size="sm" variant="outline" onClick={() => {
          setMessage('');
          void reportRequest('/notifications/' + item.id, writeReport('PATCH', {})).then(() => refresh()).catch(cause => setMessage(operationError(cause)));
        }}>Tandai dibaca</Button>}
      </li>)}</ul> : <p className="p-4 text-sm text-muted-foreground">Belum ada notifikasi.</p>}
    </Card>}
  </div>;
}

export function Preferences() {
  const { data, error, refresh } = useOperation<{email: boolean}>('/me/preferences');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  return <div className="grid max-w-xl gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Preferensi notifikasi</h1>
    <OperationState loading={!data && !error} error={message || error} />
    {data && <Card size="sm"><CardContent>
      <Field orientation="horizontal"><Checkbox id="notice-email" checked={data.email} disabled={pending} onCheckedChange={value => {
        setPending(true); setMessage('');
        void reportRequest('/me/preferences', writeReport('PATCH', { email: value === true })).then(() => refresh())
          .catch(cause => setMessage(operationError(cause))).finally(() => setPending(false));
      }} /><FieldLabel htmlFor="notice-email">Terima email pemberitahuan opsional</FieldLabel></Field>
      <p className="text-sm text-muted-foreground">Pengingat kedaluwarsa draft tetap dikirim sesuai jadwalnya.</p>
    </CardContent></Card>}
    <Link href="/privasi/permintaan" className="text-sm font-medium text-primary underline">Permintaan privasi</Link>
  </div>;
}

const privacyKinds = { ACCESS: 'Akses data', CORRECTION: 'Koreksi data', DELETION: 'Penghapusan data' };
type PrivacyRow = { id: string; kind: keyof typeof privacyKinds; state: string; response?: string; explanation?: string; version?: number };

export function PrivacyRequests({ staff = false }: { staff?: boolean }) {
  const [state, setState] = useState('OPEN');
  const [cursor, setCursor] = useState('');
  const path = staff ? '/admin/privacy/requests?state=' + state + (cursor ? '&cursor=' + cursor : '') : '/privacy/requests';
  const { data, error, refresh } = useOperation<PrivacyRow[] | {items: PrivacyRow[]; nextCursor: string | null}>(path);
  const rows = Array.isArray(data) ? data : data?.items;
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>, row?: PrivacyRow) {
    event.preventDefault(); if (pending) return;
    const element = event.currentTarget;
    const fields = Object.fromEntries(new FormData(element));
    setPending(true); setMessage('');
    try {
      await reportRequest(row ? '/admin/privacy/requests/' + row.id + '/decision' : '/privacy/requests',
        writeReport('POST', { ...fields, ...(row ? { expectedVersion: row.version } : {}) }));
      element.reset(); await refresh();
    } catch (cause) { setMessage(operationError(cause)); }
    finally { setPending(false); }
  }
  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Permintaan privasi</h1>
    <OperationState loading={!data && !error} error={message || error} />
    {staff ? <OperationField id="privacy-state" label="Status"><NativeSelect id="privacy-state" value={state} disabled={pending} onChange={event => { setState(event.target.value); setCursor(''); }}>
      <NativeSelectOption value="OPEN">Terbuka</NativeSelectOption><NativeSelectOption value="RESOLVED">Selesai</NativeSelectOption>
    </NativeSelect></OperationField>
    : <Card size="sm" className="max-w-xl"><CardContent><form className="grid gap-3" onSubmit={event => void save(event)}>
      <OperationField id="privacy-kind" label="Jenis permintaan"><NativeSelect id="privacy-kind" name="kind" className="w-full">
        {Object.entries(privacyKinds).map(([key, label]) => <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>)}
      </NativeSelect></OperationField>
      <OperationField id="privacy-explanation" label="Cakupan dan alasan"><Textarea id="privacy-explanation" name="explanation" maxLength={2000} required /></OperationField>
      <Button disabled={pending} className="w-fit">Kirim permintaan</Button>
    </form></CardContent></Card>}
    {rows?.map(row => <Card key={row.id} size="sm"><CardContent>
      <h2 className="font-semibold">{privacyKinds[row.kind]} <Badge variant="secondary">{row.state === 'OPEN' ? 'Dalam tinjauan' : 'Selesai'}</Badge></h2>
      {row.explanation && <p className="wrap-break-word whitespace-pre-wrap">{row.explanation}</p>}
      {row.response && <p className="wrap-break-word whitespace-pre-wrap">{row.response}</p>}
      {staff && row.state === 'OPEN' && <form className="grid gap-3" onSubmit={event => void save(event, row)}>
        <OperationField id={row.id + '-reason'} label="Alasan internal"><Textarea id={row.id + '-reason'} name="reason" required maxLength={2000} /></OperationField>
        <OperationField id={row.id + '-response'} label="Keputusan untuk pemohon"><Textarea id={row.id + '-response'} name="response" required maxLength={1000} /></OperationField>
        <Button className="w-fit" disabled={pending}>Catat keputusan</Button>
      </form>}
    </CardContent></Card>)}
    {staff && cursor && <Button className="w-fit" variant="outline" disabled={pending} onClick={() => setCursor('')}>Halaman pertama</Button>}
    {data && !Array.isArray(data) && data.nextCursor && <Button className="w-fit" variant="outline" disabled={pending} onClick={() => setCursor(data.nextCursor ?? '')}>Berikutnya</Button>}
  </div>;
}
