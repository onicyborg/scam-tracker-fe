'use client';

import { useEffect, useState } from 'react';
import { evidenceLimit, evidenceMime, type ReportEvidence } from '@/contracts/reports-v1';
import { Button } from '@/components/ui/button';
import { reportError, reportRequest, writeReport } from './api';

const scannerLabels = {
  AWAITING_UPLOAD: 'Unggahan belum selesai', QUEUED: 'Menunggu pemindaian',
  CLEAN: 'Lolos pemindaian', REJECTED: 'Berkas ditolak', FAILED: 'Pemindaian gagal',
};

export function EvidencePanel({ reportId, items, editable, refresh }: {
  reportId: string; items: ReportEvidence[]; editable: boolean; refresh: () => Promise<unknown>;
}) {
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [access, setAccess] = useState('');
  const [uploading, setUploading] = useState(false);
  const hasQueue = items.some(item => item.status === 'QUEUED');
  useEffect(() => {
    if (!hasQueue) return;
    const timer = window.setInterval(() => { void refresh().catch(() => setError('Status scan belum bisa dimuat.')); }, 2200);
    return () => window.clearInterval(timer);
  }, [hasQueue, refresh]);
  useEffect(() => {
    if (!access) return;
    const timer = window.setTimeout(() => setAccess(''), 55000);
    return () => window.clearTimeout(timer);
  }, [access]);

  async function upload(file: File) {
    if (uploading) return;
    setError('');
    setProgress('');
    if (!evidenceMime.some(mime => mime === file.type) || file.size < 1 || file.size > evidenceLimit(file.type)) {
      setError('Pilih JPG, PNG, WEBP hingga 10 MiB atau PDF hingga 20 MiB.');
      return;
    }
    setUploading(true);
    setProgress('Menyiapkan unggahan…');
    try {
      const intent = await reportRequest<{ id: string; uploadUrl: string }>('/evidence/uploads',
        writeReport('POST', { reportId, mime: file.type, size: file.size }));
      if (intent.uploadUrl !== '/api/v1/evidence/' + intent.id + '/content') throw new Error();
      setProgress('Mengunggah bukti…');
      await reportRequest(intent.uploadUrl.slice('/api/v1'.length), {
        method: 'PUT', headers: { 'Content-Type': file.type }, body: file,
      });
      setProgress('Bukti akan dipindai.');
      await reportRequest('/evidence/' + intent.id + '/complete', writeReport('POST', {}));
      await refresh();
    } catch (cause) {
      setProgress('');
      setError(reportError(cause));
      await refresh().catch(() => undefined);
    } finally { setUploading(false); }
  }

  async function open(id: string) {
    setError('');
    setAccess('');
    try {
      const { url } = await reportRequest<{url: string}>('/evidence/' + id + '/access');
      setAccess(url);
    } catch (cause) { setError(reportError(cause)); }
  }

  return (
    <section className="report-box grid gap-3" aria-labelledby="evidence-title">
      <h2 id="evidence-title">Bukti</h2>
      <p className="text-sm text-muted-foreground">Bukti asli bersifat privat. JPG, PNG, WEBP hingga 10 MiB atau PDF hingga 20 MiB.</p>
      {editable && <label className="report-form text-sm font-medium">
        Tambah berkas bukti
        <input type="file" accept={evidenceMime.join(',')} disabled={uploading} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void upload(file);
        }} />
      </label>}
      {progress && <p className="report-message" role="status">{progress}</p>}
      {error && <p className="report-message" role="alert">{error}</p>}
      {access && <a href={access} rel="noreferrer" className="text-primary underline">Unduh bukti privat</a>}
      {!items.length ? <p className="text-sm text-muted-foreground">Belum ada bukti.</p> : (
        <ul className="divide-y divide-border" aria-live="polite">
          {items.map((item, index) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div><strong className="text-sm">Bukti {index + 1}</strong><p className="text-sm">{scannerLabels[item.status]}</p></div>
              {item.status === 'CLEAN' && editable &&
                <Button type="button" variant="outline" className="min-h-11" onClick={() => void open(item.id)}>Siapkan unduhan</Button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
