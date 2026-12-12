'use client';

import { useState, type FormEvent } from 'react';
import type { QuotaPolicy } from '@/contracts/operations-v1';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { reportRequest, writeReport } from '@/components/reports/api';
import { displayDate, OperationField, OperationState, operationError, useOperation } from './shared';

const root = '/admin/operations';
type AuditRow = { id: string; action: string; requestId: string; reason: string; createdAt: string };
const auditLabels: Record<string, string> = {
  REPORT_APPROVE: 'Publikasi disetujui', REPORT_REJECT: 'Laporan ditolak', REPORT_REQUEST_EVIDENCE: 'Bukti tambahan diminta',
  REPORT_RESTRICT: 'Publikasi dibatasi', REPORT_RESTORE: 'Publikasi dipulihkan', QUOTA_POLICY_CHANGED: 'Kebijakan kuota diperbarui',
  CONTRIBUTION_CHANGED: 'Kuota atau suspensi akun diperbarui', LEGAL_HOLD_ENABLED: 'Penahanan data diterapkan',
  LEGAL_HOLD_RELEASED: 'Penahanan data dicabut', PRIVACY_DECIDED: 'Permintaan privasi ditinjau',
};

export function AdminOperations() {
  const metrics = useOperation<{backlog: number; scans: {state: string; count: number}[]}>(root + '/metrics');
  const policy = useOperation<{version: number; policy: QuotaPolicy}>(root + '/quota');
  const [cursor, setCursor] = useState('');
  const [contributorCursor, setContributorCursor] = useState('');
  const contributors = useOperation<{items: {id: string; alias: string}[]; nextCursor: string | null}>(root + '/contributors' +
    (contributorCursor ? '?cursor=' + contributorCursor : ''));
  const history = useOperation<{items: AuditRow[]; nextCursor: string | null}>(root + '/audit' + (cursor ? '?cursor=' + cursor : ''));
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>, action: 'quota' | 'contributors' | 'holds') {
    event.preventDefault();
    if (pending) return;
    const element = event.currentTarget;
    const fields = new FormData(element);
    const value = (name: string) => String(fields.get(name) ?? '').trim();
    const number = (name: string) => Number(value(name));
    const date = (name: string) => value(name) || null;
    const tier = (key: string) => ({ days: number(key + '-days'), approvals: number(key + '-approvals'), limit: number(key + '-limit') });
    const requestReason = value('reason');
    const body = action === 'quota' ? { expectedVersion: policy.data?.version, reason: requestReason, policy: {
      base: number('base'), established: tier('established'), trusted: tier('trusted'),
      backlog: value('backlog-until') ? { limit: number('backlog-limit'), until: date('backlog-until') } : null,
    } } : action === 'contributors' ? { reason: requestReason, suspendedUntil: date('suspend-until'),
      overrideUntil: date('override-until'), overrideLimit: value('override-limit') ? number('override-limit') : null,
    } : { enabled: value('hold-action') === 'hold', reason: requestReason };
    setPending(true); setMessage('');
    try {
      await reportRequest(root + '/' + action + (action === 'quota' ? '' : '/' + encodeURIComponent(value('id'))), writeReport('PATCH', body));
      if (action !== 'quota') element.reset();
      await Promise.all([policy.refresh(), history.refresh()]);
      setMessage('Perubahan tersimpan.');
    } catch (cause) { setMessage(operationError(cause)); }
    finally { setPending(false); }
  }

  function reason(id: string) {
    return <OperationField id={id} label="Alasan"><Textarea id={id} name="reason" required maxLength={2000} /></OperationField>;
  }

  return <div className="grid gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Operasi moderasi</h1>
    <OperationState loading={!metrics.data && !metrics.error} error={metrics.error} />
    {metrics.data && <Card size="sm"><CardContent>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div><dt>Menunggu tinjauan</dt><dd className="text-xl font-semibold">{metrics.data.backlog}</dd></div>
        <div><dt>Pemindaian gagal</dt><dd className="text-xl font-semibold">{metrics.data.scans.find(item => item.state === 'FAILED')?.count ?? 0}</dd></div>
        <div><dt>Menunggu pemindaian</dt><dd className="text-xl font-semibold">{metrics.data.scans.find(item => item.state === 'QUEUED')?.count ?? 0}</dd></div>
      </dl>
    </CardContent></Card>}
    <OperationState loading={!policy.data && !policy.error} error={policy.error} />
    {policy.data && <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card size="sm"><CardHeader><h2 className="font-semibold">Kuota pengiriman laporan</h2></CardHeader><CardContent>
        <form key={policy.data.version} className="grid gap-3" onSubmit={event => void save(event, 'quota')}>
          <OperationField id="base" label="Batas dasar per hari"><Input id="base" name="base" type="number" min={1} max={100} required defaultValue={policy.data.policy.base} /></OperationField>
          {(['established', 'trusted'] as const).map((name, index) => <fieldset key={name} className="grid gap-2 border-t pt-3 sm:grid-cols-3">
            <legend className="text-sm font-semibold">{index === 0 ? 'Tingkat menengah' : 'Tingkat lanjutan'}</legend>
            {([['days', 'Hari terverifikasi'], ['approvals', 'Laporan disetujui'], ['limit', 'Batas harian']] as const).map(([key, label]) =>
              <OperationField key={key} id={name + '-' + key} label={label}><Input id={name + '-' + key} name={name + '-' + key}
                type="number" min={1} required defaultValue={policy.data?.policy[name][key]} /></OperationField>)}
          </fieldset>)}
          <div className="grid gap-2 sm:grid-cols-2">
            <OperationField id="backlog-limit" label="Batas sementara"><Input id="backlog-limit" name="backlog-limit" type="number" min={1} max={100}
              defaultValue={policy.data.policy.backlog?.limit} /></OperationField>
            <OperationField id="backlog-until" label="Akhir batas sementara (ISO 8601)"><Input id="backlog-until" name="backlog-until"
              defaultValue={policy.data.policy.backlog?.until} placeholder="2026-12-20T00:00:00+07:00" /></OperationField>
          </div>
          {reason('quota-reason')}<Button className="w-fit" disabled={pending}>Simpan kuota</Button>
        </form>
      </CardContent></Card>
      <section className="grid gap-4">
        <Card size="sm"><CardHeader><h2 className="font-semibold">Pengaturan kontribusi</h2></CardHeader><CardContent>
          <form className="grid gap-3" onSubmit={event => void save(event, 'contributors')}>
            <OperationField id="contributor-id" label="Alias akun"><NativeSelect key={contributorCursor} id="contributor-id" name="id" className="w-full" required>
              <NativeSelectOption key="none" value="">Pilih akun</NativeSelectOption>
              {contributors.data?.items.map(item => <NativeSelectOption key={item.id} value={item.id}>{item.alias}</NativeSelectOption>)}
            </NativeSelect></OperationField>
            <div className="flex flex-wrap gap-2">
              {contributorCursor && <Button type="button" variant="outline" onClick={() => setContributorCursor('')}>Halaman pertama</Button>}
              {contributors.data?.nextCursor && <Button type="button" variant="outline"
                onClick={() => setContributorCursor(contributors.data?.nextCursor ?? '')}>Akun berikutnya</Button>}
            </div>
            <OperationField id="suspend-until" label="Suspensi sampai (ISO 8601)"><Input id="suspend-until" name="suspend-until" /></OperationField>
            <OperationField id="override-limit" label="Batas pengganti"><Input id="override-limit" name="override-limit" type="number" min={1} max={100} /></OperationField>
            <OperationField id="override-until" label="Batas pengganti sampai (ISO 8601)"><Input id="override-until" name="override-until" /></OperationField>
            {reason('contribution-reason')}<Button className="w-fit" disabled={pending}>Simpan pengaturan</Button>
          </form>
        </CardContent></Card>
        <Card size="sm"><CardHeader><h2 className="font-semibold">Penahanan data</h2></CardHeader><CardContent>
          <form className="grid gap-3" onSubmit={event => void save(event, 'holds')}>
            <OperationField id="hold-id" label="Referensi laporan"><Input id="hold-id" name="id" required /></OperationField>
            <OperationField id="hold-action" label="Tindakan"><NativeSelect id="hold-action" name="hold-action" className="w-full">
              <NativeSelectOption value="hold">Terapkan penahanan</NativeSelectOption><NativeSelectOption value="release">Cabut penahanan</NativeSelectOption>
            </NativeSelect></OperationField>
            {reason('hold-reason')}<Button className="w-fit" disabled={pending}>Simpan tindakan</Button>
          </form>
        </CardContent></Card>
      </section>
    </div>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {history.data && <Card size="sm"><CardHeader><h2 className="font-semibold">Riwayat audit</h2></CardHeader><CardContent>
      {history.data.items.map(item => <div key={item.id} className="grid gap-1 border-t pt-2 text-sm">
        <p className="font-medium">{auditLabels[item.action] ?? item.action}</p>
        <p className="wrap-break-word">{item.reason}</p>
        <p className="wrap-break-word text-xs text-muted-foreground">{displayDate(item.createdAt)} · {item.requestId}</p>
      </div>)}
      {!history.data.items.length && <p className="text-sm text-muted-foreground">Belum ada tindakan tercatat.</p>}
      <div className="flex gap-2">
        {cursor && <Button variant="outline" onClick={() => setCursor('')}>Halaman pertama</Button>}
        {history.data.nextCursor && <Button variant="outline" onClick={() => setCursor(history.data?.nextCursor ?? '')}>Berikutnya</Button>}
      </div>
    </CardContent></Card>}
  </div>;
}
