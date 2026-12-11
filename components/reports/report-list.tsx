'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Plus } from 'lucide-react';
import type { ReportView } from '@/contracts/reports-v1';
import { Button } from '@/components/ui/button';
import { reportError, reportLabels, reportRequest } from './api';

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
      <div className="report-intro">
        <h1>Laporan saya</h1>
        <p>Buka draft, lihat status tinjauan, atau buat laporan baru.</p>
      </div>
      <div className="report-actions mb-5">
        <Button asChild><Link href="/laporan/baru"><Plus aria-hidden="true" /> Buat laporan</Link></Button>
      </div>
      {error ? <p role="alert" className="report-message">{error} <Link className="underline" href="/masuk">Masuk</Link></p>
        : !reports ? <p role="status">Memuat laporan…</p>
          : reports.length === 0 ? <div className="report-box"><FileText className="mb-2 text-primary" aria-hidden="true" /><p>Belum ada laporan.</p></div>
            : <ul className="grid gap-3">
              {reports.map(report => <li className="report-box" key={report.id}>
                <Link className="block font-semibold text-primary underline-offset-4 hover:underline" href={'/laporan/' + report.id}>
                  {report.fields.chronology?.slice(0, 75) || 'Laporan tanpa kronologi'}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">{reportLabels[report.state]} · {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(report.updatedAt))}</p>
              </li>)}
            </ul>}
    </>
  );
}
