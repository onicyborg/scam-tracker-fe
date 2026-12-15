'use client';

import Link from 'next/link';
import { FilePlus2, Files } from 'lucide-react';
import { EmptyState, ReportCard } from '@/components/app/report-card';
import { Page, PageHeader } from '@/components/app/shell';
import { Button } from '@/components/ui/button';
import { errorMessage, useApi } from '@/lib/api';
import type { ReportSummary } from '@/lib/types';

export default function MyReportsPage() {
  const { data, error } = useApi<{ items: ReportSummary[] }>('/me/reports');
  const proposals = data?.items.reduce((sum, report) => sum + report.counts.proposals, 0) ?? 0;
  return (
    <Page>
      <PageHeader eyebrow="Kontribusimu" title="Laporan saya" description="Pantau laporan yang kamu buat, tinjau usulan informasi dari pengguna lain, dan balas diskusi."
        actions={<Button asChild><Link href="/lapor"><FilePlus2 className="size-4" /> Buat laporan</Link></Button>} />
      {proposals > 0 && <p className="mb-4 rounded-xl border border-warning/40 bg-warning-surface p-3 text-sm">
        Ada <strong>{proposals} usulan informasi</strong> yang menunggu keputusanmu. Buka laporannya lalu pilih tab Canvas.
      </p>}
      {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
      {!data && !error && <div className="grid gap-4 md:grid-cols-2">{[0, 1].map(i => <div key={i} className="h-44 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />)}</div>}
      {data && !data.items.length && <EmptyState icon={Files} title="Kamu belum membuat laporan"
        action={<Button asChild><Link href="/lapor">Buat laporan</Link></Button>}>
        Pernah tertipu atau hampir tertipu? Laporanmu membantu orang lain mengenali pola yang sama.
      </EmptyState>}
      {data && data.items.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.items.map(report => <ReportCard key={report.code} report={report} showStatus />)}</div>}
    </Page>
  );
}
