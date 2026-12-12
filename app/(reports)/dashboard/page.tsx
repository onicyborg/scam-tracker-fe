'use client';

import Link from 'next/link';
import { ArrowUpRight, Files, FolderOpen } from 'lucide-react';
import { usePhaseData } from '@/components/phase07/api';
import { Button } from '@/components/ui/button';
import { type CaseSummary, type Page, displayDay } from '@/components/cases/api';
import type { ReportView } from '@/contracts/reports-v1';
import { reportLabels } from '@/components/reports/api';

export default function DashboardPage() {
  const cases = usePhaseData<Page<CaseSummary>>('/cases');
  const reports = usePhaseData<ReportView[]>('/reports');
  const pending = reports.value?.filter(r => r.state === 'DRAFT' || r.state === 'NEEDS_EVIDENCE');
  return <div className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
    <h1 className="text-3xl font-semibold tracking-tight">Beranda</h1><Button asChild><Link href="/laporan/baru">Buat laporan</Link></Button></header>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border bg-card p-5"><h2 className="flex items-center gap-2 font-semibold"><Files className="size-5 text-primary"/>Perlu ditindaklanjuti</h2>
        {reports.error && <p role="alert">{reports.error}</p>}
        {pending?.length === 0 && <p className="py-3 text-muted-foreground">Semua laporanmu sudah ditindaklanjuti.</p>}
        {pending?.slice(0,5).map(r=><Link key={r.id} className="mt-2 block border-t py-3 hover:text-primary" href={'/laporan/'+r.id}>
          <small>{reportLabels[r.state]}</small><p className="line-clamp-2 font-medium">{r.fields.chronology || 'Lanjutkan draft'}</p></Link>)}
        <Link className="text-sm font-medium text-primary underline" href="/laporan">Semua laporan</Link></section>
      <section className="rounded-xl bg-sidebar p-5 text-white"><h2 className="flex items-center gap-2 font-semibold"><FolderOpen className="size-5"/>Kasus yang diikuti</h2>
        {cases.error && <p role="alert">{cases.error}</p>}
        {cases.value?.items.length === 0 && <p className="py-3">Kasus akan muncul setelah kamu mengirim laporan atau menerima undangan.</p>}
        {cases.value?.items.slice(0,5).map(c=><Link key={c.id} className="mt-2 flex items-center justify-between gap-2 border-t border-white/30 py-3" href={c.accepted?'/kasus/'+c.id:'/kasus'}>
          <span><small>{c.accepted ? displayDay(c.updatedAt) : 'Undangan menunggu'}</small><span className="block">{c.title}</span></span><ArrowUpRight size={18}/></Link>)}
        <Link href="/kasus" className="text-sm underline">Buka daftar kasus</Link></section>
    </div></div>;
}
