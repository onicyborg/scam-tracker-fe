'use client';

import { Archive, Download, FileText, ShieldCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { exportDisclaimer, exportFormats, type ExportFormat } from '@/contracts/phase07-v1';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { displayDay, type CaseDetail, type HistoryItem, type Page } from '@/components/cases/api';
import { FormMessage, phaseError, phaseRequest, phaseWrite, usePhaseData } from './api';

type Job = { id: string; version: number; format: ExportFormat; originals: boolean; createdAt: string; expiresAt: string;
  status: 'QUEUED' | 'RENDERING' | 'READY' | 'FAILED' | 'REVOKED' | 'EXPIRED' };
const labels = { QUEUED: 'Dalam antrean', RENDERING: 'Sedang dibuat', READY: 'Siap diunduh', FAILED: 'Gagal', REVOKED: 'Akses dicabut', EXPIRED: 'Kedaluwarsa' };

export function ExportsPanel({ detail, initialVersion }: { detail: CaseDetail; initialVersion: number }) {
  const path = '/cases/' + detail.id;
  const jobs = usePhaseData<Page<Job>>(path + '/exports', 2500);
  const permissions = usePhaseData<{ original: boolean; grants: string[] }>(path + '/export-permissions', 5000);
  const history = usePhaseData<Page<HistoryItem, number>>(path + '/history');
  const [moreVersions, setMoreVersions] = useState<HistoryItem[]>([]);
  const [versionCursor, setVersionCursor] = useState<number | null>();
  const [version, setVersion] = useState(initialVersion);
  const [originals, setOriginals] = useState(false);
  const showOriginals = originals && !!permissions.value?.original;
  const evidence = usePhaseData<{ items: { id: string; mime: string }[] }>(showOriginals ? path + '/exports/evidence?version=' + version : null);
  const attempt = useRef<{ key: string; data: string } | undefined>(undefined);
  const [link, setLink] = useState<{ id: string; url: string }>();
  const [extra, setExtra] = useState<Job[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const payload = { version, format: fields.get('format'), originals: showOriginals, evidenceIds: showOriginals ? fields.getAll('evidence') : [] };
    const keyData = JSON.stringify(payload);
    if (attempt.current?.data !== keyData) attempt.current = { data: keyData, key: crypto.randomUUID() };
    setBusy(true); setIssue(''); setNotice('');
    try {
      await phaseWrite(path + '/exports', 'POST', { ...payload, requestKey: attempt.current.key });
      attempt.current = undefined; jobs.reload(); setExtra([]); setCursor(undefined); setNotice('Permintaan ekspor masuk antrean.');
    } catch (error) { setIssue(phaseError(error)); }
    finally { setBusy(false); }
  }

  async function download(id: string) {
    setIssue(''); setLink(undefined); setBusy(true);
    try {
      const result = await phaseWrite<{ url: string }>('/exports/' + id + '/download', 'POST', {});
      setLink({ id, url: result.url });
    } catch (error) { setIssue(phaseError(error)); }
    finally { setBusy(false); }
  }

  async function grant(memberId: string, enabled: boolean) {
    setBusy(true); setIssue(''); setNotice('');
    try {
      await phaseWrite(path + '/export-permissions', 'POST', { memberId, enabled });
      permissions.reload(); setNotice(enabled ? 'Izin ekspor bukti asli diberikan.' : 'Izin ekspor bukti asli dicabut.');
    } catch (error) { setIssue(phaseError(error)); }
    finally { setBusy(false); }
  }

  async function more(kind: 'versions' | 'jobs') {
    try {
      if (kind === 'versions') {
        const result = await phaseRequest<Page<HistoryItem, number>>(path + '/history?before=' + (versionCursor ?? history.value?.nextCursor));
        setMoreVersions(items => [...items, ...result.items]); setVersionCursor(result.nextCursor);
      } else {
        const result = await phaseRequest<Page<Job>>(path + '/exports?cursor=' + (cursor ?? jobs.value?.nextCursor));
        setExtra(items => [...items, ...result.items]); setCursor(result.nextCursor ?? '');
      }
      setIssue('');
    } catch (error) { setIssue(phaseError(error)); }
  }

  const versions = [...new Set([initialVersion, detail.version, ...(history.value?.items ?? []).map(item => item.version),
    ...moreVersions.map(item => item.version)])].sort((a, b) => b - a);

  return <section className="space-y-4">
    <div><h2 className="text-lg font-semibold">Ekspor dokumentasi</h2>
      <p className="mt-1 text-sm text-muted-foreground">{exportDisclaimer}</p></div>
    <FormMessage error={issue || jobs.error || permissions.error || evidence.error} message={notice} />
    <div className="grid gap-4 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <form onSubmit={submit} className="space-y-3 rounded-xl border bg-card p-4">
          <h3 className="flex items-center gap-2 font-semibold"><FileText className="size-4 text-primary" aria-hidden="true" /> Permintaan baru</h3>
          <label className="grid gap-1.5 text-sm font-medium">Versi snapshot
            <NativeSelect className="w-full" value={version} onChange={event => setVersion(Number(event.target.value))}>
              {versions.map(value => <NativeSelectOption key={value} value={value}>Versi {value}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          {versionCursor !== null && (versionCursor ?? history.value?.nextCursor) &&
            <Button variant="ghost" size="sm" type="button" onClick={() => void more('versions')}>Muat versi lebih lama</Button>}
          <label className="grid gap-1.5 text-sm font-medium">Format dokumen
            <NativeSelect name="format" className="w-full" defaultValue="pdf">
              {exportFormats.map(value => <NativeSelectOption key={value} value={value}>{value.toUpperCase()}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <p className="text-sm text-muted-foreground">Ekspor tersamar menyertakan struktur kasus dan bukti tersamar yang tersedia.</p>
          {!!permissions.value?.original && <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={originals} onCheckedChange={value => setOriginals(value === true)} /> Sertakan bukti asli yang saya pilih
          </label>}
          {showOriginals && <fieldset key={version} className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Bukti asli milikmu pada snapshot</legend>
            {evidence.value?.items.map(item => <label key={item.id} className="flex items-center gap-2 text-sm">
              <Checkbox name="evidence" value={item.id} /> {item.mime} · {item.id.slice(-6)}
            </label>)}
            {evidence.value?.items.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada bukti asli yang dapat disertakan.</p>}
            <p className="text-xs text-muted-foreground">Mode asli juga menyertakan judul, label, dan catatan kasus.</p>
          </fieldset>}
          <Button type="submit" disabled={busy || showOriginals && !evidence.value?.items.length}><Archive aria-hidden="true" /> Buat ekspor</Button>
        </form>
        {detail.role === 'owner' && permissions.value && <section className="rounded-xl border bg-card p-4">
          <h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-primary" aria-hidden="true" /> Izin ekspor bukti asli</h3>
          <p className="my-2 text-sm text-muted-foreground">Setiap anggota tetap membutuhkan izin membaca bukti yang dipilih.</p>
          <ul className="divide-y">
            {detail.members.filter(item => item.accepted).map(member => {
              const enabled = permissions.value?.grants.includes(member.id) ?? false;
              return <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="break-all font-medium">{member.alias}</span>
                <Button type="button" size="sm" variant="outline" disabled={busy} aria-label={(enabled ? 'Cabut izin ' : 'Beri izin ') + member.alias}
                  onClick={() => void grant(member.id, !enabled)}>{enabled ? 'Cabut izin' : 'Beri izin'}</Button>
              </li>;
            })}
          </ul>
        </section>}
      </div>
      <section className="self-start overflow-hidden rounded-xl border bg-card" aria-label="Riwayat ekspor">
        <h3 className="border-b px-4 py-3 font-semibold">Riwayat ekspor</h3>
        {!jobs.value && !jobs.error && <p role="status" className="p-4 text-sm text-muted-foreground">Memuat ekspor…</p>}
        {jobs.value?.items.length === 0 && <p className="p-4 text-sm text-muted-foreground">Belum ada permintaan ekspor.</p>}
        <ul className="divide-y">
          {(jobs.value?.items ?? []).concat(extra).map(job => <li key={job.id} className="space-y-2 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-medium">{job.format.toUpperCase()} · Versi {job.version}</p>
                <p className="text-sm text-muted-foreground">{labels[job.status]} · {job.originals ? 'Bukti asli' : 'Tersamar'}</p>
                <p className="text-xs text-muted-foreground">{displayDay(job.createdAt)}</p>
              </div>
              {job.status === 'READY' && <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => void download(job.id)}>
                <Download aria-hidden="true" /> Siapkan unduhan
              </Button>}
            </div>
            {link?.id === job.id && <p className="text-sm">
              <a href={link.url} target="_blank" rel="noreferrer" className="font-medium text-primary underline">Unduh arsip ZIP</a>
              <span className="ml-2 text-muted-foreground">Tautan berlaku 60 detik.</span>
            </p>}
          </li>)}
        </ul>
        {(cursor ?? jobs.value?.nextCursor) && <div className="p-3"><Button variant="outline" onClick={() => void more('jobs')}>Muat ekspor lainnya</Button></div>}
      </section>
    </div>
  </section>;
}
