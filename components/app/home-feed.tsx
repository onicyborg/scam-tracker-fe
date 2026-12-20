'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { ReportCard } from '@/components/app/report-card';
import { useApi } from '@/lib/api';
import { relative } from '@/lib/format';
import type { Notification, ReportSummary } from '@/lib/types';

export function HomeFeed() {
  const mine = useApi<{ items: ReportSummary[] }>('/me/reports?pageSize=10');
  const latest = useApi<{ items: ReportSummary[] }>('/reports');
  const notes = useApi<{ unread: number; items: Notification[] }>('/notifications?pageSize=10');
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        {!!mine.data?.items.length && <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Laporanmu</h2><Link href="/laporan-saya" className="text-sm text-primary hover:underline">Semua</Link></div>
          <div className="grid gap-4 md:grid-cols-2">{mine.data.items.slice(0, 2).map(r => <ReportCard key={r.code} report={r} showStatus />)}</div>
        </section>}
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Laporan terbaru</h2><Link href="/laporan" className="text-sm text-primary hover:underline">Jelajahi</Link></div>
          {!latest.data && <div className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />}
          {latest.data && !latest.data.items.length && <p className="st-card p-5 text-sm text-muted-foreground">Belum ada laporan publik.</p>}
          <div className="grid gap-4 md:grid-cols-2">{latest.data?.items.slice(0, 4).map(r => <ReportCard key={r.code} report={r} />)}</div>
        </section>
      </div>
      <aside>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Notifikasi</h2><Link href="/notifikasi" className="text-sm text-primary hover:underline">Semua</Link></div>
        <ul className="st-card divide-y">
          {notes.data?.items.slice(0, 6).map(n => <li key={n.id} className="p-4">
            <Link href={n.reportCode ? '/laporan/' + n.reportCode : '/notifikasi'} className="block hover:text-primary">
              <span className="flex items-center justify-between gap-2 text-sm font-medium">{n.title}{!n.read && <span className="size-2 rounded-full bg-warning" />}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{n.body}</span>
              <span className="mt-1 block text-[0.7rem] text-muted-foreground">{relative(n.createdAt)}</span>
            </Link></li>)}
          {notes.data && !notes.data.items.length && <li className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Bell className="size-4" /> Belum ada notifikasi.</li>}
          {!notes.data && <li className="h-32 animate-pulse bg-muted motion-reduce:animate-none" />}
        </ul>
      </aside>
    </div>
  );
}
