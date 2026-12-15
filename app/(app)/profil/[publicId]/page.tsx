'use client';

import { use } from 'react';
import { EyeOff, FileText, GitBranch, MessagesSquare } from 'lucide-react';
import { Avatar } from '@/components/app/avatar';
import { EmptyState, ReportCard } from '@/components/app/report-card';
import { Page } from '@/components/app/shell';
import { errorMessage, useApi } from '@/lib/api';
import type { Persona, ReportSummary } from '@/lib/types';

type Profile = { persona: Persona; stats: { reports: number; approvedIntel: number; messages: number }; reports: ReportSummary[] };

export default function ProfilePage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = use(params);
  const { data, error } = useApi<Profile>('/profiles/' + publicId);
  if (error) return <Page><EmptyState icon={EyeOff} title="Profil tidak ditemukan">{errorMessage(error)}</EmptyState></Page>;
  if (!data) return <Page><div className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" /></Page>;
  const stats = [
    { icon: FileText, label: 'Laporan tayang', value: data.stats.reports },
    { icon: GitBranch, label: 'Informasi disetujui', value: data.stats.approvedIntel },
    { icon: MessagesSquare, label: 'Pesan diskusi', value: data.stats.messages },
  ];
  return (
    <Page>
      <header className="st-card mb-6 flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar persona={data.persona} size={84} className="rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-primary">Persona publik</p>
          <h1 className="mt-1 text-2xl font-semibold">@{data.persona.alias}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><EyeOff className="size-4" /> Identitas asli disembunyikan untuk mencegah doxing.</p>
        </div>
        <dl className="grid grid-cols-3 gap-3 sm:w-96">
          {stats.map(({ icon: Icon, label, value }) => <div key={label} className="rounded-xl border bg-background/50 p-3 text-center">
            <dt className="flex flex-col items-center gap-1 text-[0.7rem] leading-tight text-muted-foreground"><Icon className="size-4 text-primary" />{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>)}
        </dl>
      </header>
      <h2 className="mb-3 text-lg font-semibold">Laporan terbaru</h2>
      {data.reports.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.reports.map(report => <ReportCard key={report.code} report={report} />)}</div>
        : <p className="text-sm text-muted-foreground">Belum ada laporan yang tayang.</p>}
    </Page>
  );
}
