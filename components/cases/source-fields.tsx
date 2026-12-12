'use client';

import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import type { Source } from '@/contracts/cases-v1';
import { reportLabels, reportRequest } from '@/components/reports/api';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

function MessageSource({ id }: { id: string }) {
  const [message, setMessage] = useState<{ alias: string; body: string }>();
  const [error, setError] = useState('');
  async function open() {
    if (message) { setMessage(undefined); return; }
    try { setError(''); setMessage(await reportRequest('/posts/' + id)); }
    catch { setError('Pesan sumber tidak tersedia.'); }
  }
  return <span className="block"><button type="button" className="font-medium text-primary underline" aria-expanded={!!message} onClick={open}>Lihat pesan sumber</button>
    {message && <span className="mt-1 block rounded-md border-l-2 border-primary bg-muted p-2"><strong>{message.alias}</strong> · {message.body}</span>}
    {error && <span role="status">{error}</span>}</span>;
}

export function SourceList({ sources, restrictedSources }: { sources: Source[]; restrictedSources: number }) {
  if (!sources.length && !restrictedSources) return <span className="text-muted-foreground">Belum ada sumber</span>;
  return <ul className="space-y-1 text-sm text-muted-foreground">
    {sources.map((source, index) => <li key={index} className="break-words">
      {source.kind === 'message' ? <MessageSource id={source.id} /> : source.kind === 'note' ? source.text : source.kind === 'report'
        ? <Link className="font-medium text-primary underline underline-offset-2" href={'/laporan/' + source.id}>Buka laporan sumber</Link>
        : <Link className="font-medium text-primary underline underline-offset-2" href={'/api/v1/evidence/' + source.id + '/status'} target="_blank" rel="noreferrer">Lihat status bukti</Link>}
    </li>)}
    {restrictedSources > 0 && <li>{restrictedSources} sumber dengan akses terbatas</li>}
  </ul>;
}

export function sourceFrom(form: FormData): Source[] {
  const value = String(form.get('sourceValue') ?? '').trim();
  const kind = form.get('sourceKind');
  if (!value) return [];
  return kind === 'report' || kind === 'evidence' ? [{ kind, id: value }] : [{ kind: 'note', text: value }];
}

type ReportSource = { id: string; state: keyof typeof reportLabels; fields: { chronology?: string } };

export function SourceField({ required = false }: { required?: boolean }) {
  const id = useId();
  const [kind, setKind] = useState('note');
  const [reportId, setReportId] = useState('');
  const [reports, setReports] = useState<ReportSource[]>();
  const [evidence, setEvidence] = useState<{ id: string; mime: string; status: string }[]>();
  const [lookupError, setLookupError] = useState(false);

  useEffect(() => {
    if (kind === 'note') return;
    let live = true;
    reportRequest<ReportSource[]>('/reports').then(data => {
      if (live) setReports(data);
    }).catch(() => { if (live) setLookupError(true); });
    return () => { live = false; };
  }, [kind]);
  useEffect(() => {
    if (kind !== 'evidence' || !reportId) return;
    let live = true;
    reportRequest<{ evidence: { id: string; mime: string; status: string }[] }>('/reports/' + reportId).then(data => {
      if (live) setEvidence(data.evidence.filter(item => item.status === 'CLEAN'));
    }).catch(() => { if (live) setLookupError(true); });
    return () => { live = false; };
  }, [kind, reportId]);

  const chooseReport = (name: string, onChange?: (value: string) => void) => <NativeSelect id={id + '-report'} name={name}
    className="w-full" required={required || kind === 'evidence'} onChange={onChange ? event => onChange(event.target.value) : undefined}>
    <NativeSelectOption value="">Pilih laporan</NativeSelectOption>
    {reports?.map(item => <NativeSelectOption key={item.id} value={item.id}>
      {item.fields.chronology?.slice(0, 65) || reportLabels[item.state]} · {item.id.slice(-6)}
    </NativeSelectOption>)}
  </NativeSelect>;

  return <fieldset className="space-y-2 rounded-lg border p-3">
    <legend className="px-1 text-sm font-medium">Sumber {required ? '' : '(opsional)'}</legend>
    <Label htmlFor={id + '-kind'}>Jenis sumber</Label>
    <NativeSelect id={id + '-kind'} name="sourceKind" value={kind} className="w-full" onChange={event => {
      setKind(event.target.value); setReportId(''); setEvidence(undefined); setLookupError(false);
    }}>
      <NativeSelectOption value="note">Catatan</NativeSelectOption>
      <NativeSelectOption value="report">Laporan saya</NativeSelectOption>
      <NativeSelectOption value="evidence">Bukti dari laporan saya</NativeSelectOption>
    </NativeSelect>
    {kind === 'note' ? <>
      <Label htmlFor={id + '-text'}>Catatan sumber</Label>
      <Input id={id + '-text'} name="sourceValue" maxLength={240} required={required} />
    </> : <>
      <Label htmlFor={id + '-report'}>Laporan sumber</Label>
      {kind === 'report' ? chooseReport('sourceValue') : chooseReport('sourceReport', value => {
        setReportId(value); setEvidence(undefined); setLookupError(false);
      })}
      {reports?.length === 0 && <p className="text-sm text-muted-foreground">Belum ada laporan milikmu.</p>}
      {kind === 'evidence' && reportId && <>
        <Label htmlFor={id + '-evidence'}>Bukti sumber</Label>
        <NativeSelect id={id + '-evidence'} name="sourceValue" className="w-full" required={required}>
          <NativeSelectOption value="">Pilih bukti</NativeSelectOption>
          {evidence?.map(item => <NativeSelectOption key={item.id} value={item.id}>{item.mime} · {item.id.slice(-6)}</NativeSelectOption>)}
        </NativeSelect>
        {evidence?.length === 0 && <p className="text-sm text-muted-foreground">Laporan ini belum memiliki bukti yang lolos pemindaian.</p>}
      </>}
    </>}
    {lookupError && <p role="alert" className="text-sm text-destructive">Sumber belum bisa dimuat. Pilih jenis sumber lagi untuk mencoba ulang.</p>}
  </fieldset>;
}
