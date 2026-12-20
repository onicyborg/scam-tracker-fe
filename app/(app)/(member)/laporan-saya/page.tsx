'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FilePlus2, Files } from 'lucide-react';
import { EmptyState, ReportCard } from '@/components/app/report-card';
import { Page, PageHeader } from '@/components/app/shell';
import { Button } from '@/components/ui/button';
import { Pagination, usePaging, type Paged } from '@/components/ui/pagination';
import { errorMessage, useApi } from '@/lib/api';
import type { ReportSummary } from '@/lib/types';

export default function MyReportsPage() {
  const [status, setStatus] = useState('');
  const paging = usePaging(status);
  const { data, error } = useApi<Paged<ReportSummary> & { proposals: number }>(`/me/reports?${status ? 'status=' + status + '&' : ''}${paging.query}`);
  const proposals = data?.proposals ?? 0;
  return (
    <Page>
      <PageHeader eyebrow="Kontribusimu" title="Laporan saya" description="Pantau laporan yang kamu buat, tinjau usulan informasi dari pengguna lain, dan balas diskusi."
        actions={<Button asChild><Link href="/lapor"><FilePlus2 className="size-4" /> Buat laporan</Link></Button>} />
      {proposals > 0 && <p className="mb-4 rounded-xl border border-warning/40 bg-warning-surface p-3 text-sm">
        Ada <strong>{proposals} usulan informasi</strong> yang menunggu keputusanmu. Buka laporannya lalu pilih tab Canvas.
      </p>}
      <div id={paging.anchorId} className="mb-4 flex scroll-mt-20 flex-wrap gap-2">
        {[['', 'Semua'], ['PUBLISHED', 'Tayang'], ['HIDDEN', 'Disembunyikan'], ['WITHDRAWN', 'Ditarik']].map(([value, label]) =>
          <Button key={value} size="sm" variant={status === value ? 'secondary' : 'ghost'} onClick={() => setStatus(value)}>{label}</Button>)}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
      {!data && !error && <div className="grid gap-4 md:grid-cols-2">{[0, 1].map(i => <div key={i} className="h-44 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />)}</div>}
      {data && !data.items.length && status && <p className="st-card p-6 text-center text-sm text-muted-foreground">Tidak ada laporan dengan status ini.</p>}
      {data && !data.items.length && !status && <EmptyState icon={Files} title="Kamu belum membuat laporan"
        action={<Button asChild><Link href="/lapor">Buat laporan</Link></Button>}>
        Pernah tertipu atau hampir tertipu? Laporanmu membantu orang lain mengenali pola yang sama.
      </EmptyState>}
      {data && data.items.length > 0 && <>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.items.map(report => <ReportCard key={report.code} report={report} showStatus />)}</div>
        <Pagination className="mt-6" label="laporan" page={paging.page} pageSize={paging.pageSize} total={data.total} onPage={paging.setPage} onPageSize={paging.setPageSize} />
      </>}
    </Page>
  );
}
