'use client';

import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Download, FileImage, LockKeyhole, Paperclip, Upload } from 'lucide-react';
import { evidenceLimit, evidenceMime, type ReportEvidence } from '@/contracts/reports-v1';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Field, FieldDescription } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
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
  const fileInput = useRef<HTMLInputElement>(null);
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
      setProgress('Menyiapkan pemindaian…');
      await reportRequest('/evidence/' + intent.id + '/complete', writeReport('POST', {}));
      await refresh();
      setProgress('');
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
    <Card size="sm" className="gap-3" role="region" aria-labelledby="evidence-title">
      <CardHeader>
        <h2 id="evidence-title" className="flex items-center gap-2 text-base font-semibold">
          <Paperclip className="size-4 text-primary" aria-hidden="true" />Bukti
        </h2>
        <CardDescription className="flex items-start gap-1.5">
          <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />Bukti asli tersimpan secara privat.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {editable && <Field className="min-w-0 gap-1.5">
          <Button type="button" variant="outline" className="h-11 justify-start md:h-9" aria-describedby="evidence-format"
            disabled={uploading} onClick={() => fileInput.current?.click()}>
            <Upload aria-hidden="true" />Tambah berkas bukti
          </Button>
          <Input ref={fileInput} type="file" className="hidden"
            accept={evidenceMime.join(',')} disabled={uploading} onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void upload(file);
            }} />
          <FieldDescription id="evidence-format">JPG, PNG, WEBP hingga 10 MiB atau PDF hingga 20 MiB.</FieldDescription>
        </Field>}
        {progress && <Alert role="status"><AlertDescription>{progress}</AlertDescription></Alert>}
        {error && <Alert variant="destructive"><CircleAlert aria-hidden="true" /><AlertDescription>{error}</AlertDescription></Alert>}
        {access && <Button asChild variant="secondary" className="h-11 w-fit max-w-full md:h-9">
          <a href={access} rel="noreferrer"><Download aria-hidden="true" />Unduh bukti privat</a>
        </Button>}
        {!items.length ? <p className="rounded-md border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">Belum ada bukti.</p> : (
          <ul className="divide-y divide-border border-y border-border" aria-live="polite">
            {items.map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <FileImage className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong className="text-sm font-medium">Bukti {index + 1}</strong>
                    <Badge variant={item.status === 'REJECTED' || item.status === 'FAILED' ? 'destructive' : item.status === 'CLEAN' ? 'secondary' : 'outline'}>
                      {scannerLabels[item.status]}
                    </Badge>
                  </div>
                </div>
                {item.status === 'CLEAN' && editable &&
                  <Button type="button" variant="outline" size="sm" className="h-11 md:h-8" onClick={() => void open(item.id)}>
                    <Download aria-hidden="true" />Siapkan unduhan
                  </Button>}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
