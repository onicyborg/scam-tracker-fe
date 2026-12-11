'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CircleAlert, FileText, LockKeyhole, Plus } from 'lucide-react';
import { categories, type ReportView } from '@/contracts/reports-v1';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { reportError, reportLabels, reportRequest } from './api';

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });

export function ReportList() {
  const [reports, setReports] = useState<ReportView[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    void reportRequest<ReportView[]>('/reports', { signal: abort.signal }).then(setReports).catch(cause => {
      if (!abort.signal.aborted) setError(reportError(cause));
    });
    return () => abort.abort();
  }, []);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Laporan saya</h1>
          <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Draft dan berkas bukti tersimpan secara privat.
          </p>
        </div>
        <Button asChild className="h-11 w-full sm:w-auto md:h-9">
          <Link href="/laporan/baru"><Plus aria-hidden="true" />Buat laporan</Link>
        </Button>
      </div>
      {error ? <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertDescription>{error} <Link className="font-medium underline" href="/masuk">Masuk</Link></AlertDescription>
      </Alert> : (
        <Card className="gap-0 py-0">
          {!reports ? <div role="status" className="grid gap-3 p-4">
            <span className="sr-only">Memuat laporan…</span>
            <Skeleton className="h-8" /><Skeleton className="h-8" /><Skeleton className="h-8" />
          </div> : reports.length === 0 ? <div className="flex items-start gap-3 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary"><FileText className="size-5" aria-hidden="true" /></span>
            <div>
              <h2 className="text-sm font-semibold">Belum ada laporan</h2>
              <p className="mt-1 text-sm text-muted-foreground">Mulai dengan kronologi. Kamu bisa menambahkan bukti setelah draft tersimpan.</p>
            </div>
          </div> : <>
            <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1fr)_10rem_8rem_1rem] gap-4 rounded-t-xl border-b border-border bg-muted/65 px-4 py-2.5 text-sm font-medium text-muted-foreground md:grid">
              <span>Laporan</span><span>Status</span><span>Diperbarui</span>
            </div>
            <ul className="divide-y divide-border">
              {reports.map(report => (
                <li key={report.id}>
                  <Link href={'/laporan/' + report.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 outline-none transition-colors hover:bg-accent/55 focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none md:grid-cols-[minmax(0,1fr)_10rem_8rem_1rem] md:gap-4">
                    <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                      <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-semibold">{report.fields.chronology?.slice(0, 100) || 'Laporan tanpa kronologi'}</p>
                        <p className="text-xs text-muted-foreground">{categories.find(category => category.code === report.fields.category)?.label ?? 'Kategori belum diisi'}</p>
                      </div>
                    </div>
                    <Badge variant={report.state === 'DRAFT' ? 'outline' : 'secondary'}>{reportLabels[report.state]}</Badge>
                    <time dateTime={report.updatedAt} className="justify-self-end text-xs text-muted-foreground md:justify-self-start md:text-sm">{dateFormat.format(new Date(report.updatedAt))}</time>
                    <ChevronRight className="hidden size-4 text-muted-foreground md:block" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </>}
        </Card>
      )}
    </>
  );
}
