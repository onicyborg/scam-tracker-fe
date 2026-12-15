import Link from 'next/link';
import { GitBranch, MapPin, MessagesSquare } from 'lucide-react';
import { Avatar } from '@/components/app/avatar';
import { relative } from '@/lib/format';
import type { ReportSummary } from '@/lib/types';

export const statusLabel: Record<string, string> = { PUBLISHED: 'Tayang', HIDDEN: 'Disembunyikan', WITHDRAWN: 'Ditarik' };

export function ReportCard({ report, showStatus }: { report: ReportSummary; showStatus?: boolean }) {
  return (
    <article className="st-card group relative flex flex-col gap-3 p-4 transition-colors hover:border-primary/50 motion-reduce:transition-none">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-2"><span className="font-mono text-primary">{report.code}</span><span>{report.categoryLabel}</span></span>
        {showStatus && report.status !== 'PUBLISHED'
          ? <span className="st-chip" data-tone={report.status === 'HIDDEN' ? 'danger' : undefined}>{statusLabel[report.status]}</span>
          : <span>{relative(report.createdAt)}</span>}
      </div>
      <h3 className="text-[1.02rem] font-semibold leading-snug">
        <Link href={'/laporan/' + report.code} className="after:absolute after:inset-0 group-hover:text-primary">{report.title}</Link>
      </h3>
      {report.targets.length > 0 && <ul className="flex flex-wrap gap-1.5">
        {report.targets.map(target => <li key={target.kind + target.display} className="rounded-md border bg-background/60 px-2 py-1 font-mono text-xs">
          {target.providerLabel ? target.providerLabel + ' ' : ''}{target.display}
        </li>)}
      </ul>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-2"><Avatar persona={report.author} size={20} className="rounded" />@{report.author.alias}</span>
        <span className="flex items-center gap-3">
          {report.district && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{report.district.name.replace(/^(Kabupaten|Kota) /, '')}</span>}
          <span className="flex items-center gap-1" title="Informasi di canvas"><GitBranch className="size-3.5" />{report.counts.intel}</span>
          <span className="flex items-center gap-1" title="Pesan diskusi"><MessagesSquare className="size-3.5" />{report.counts.messages}</span>
        </span>
      </div>
    </article>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: typeof MapPin; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="st-card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-6" aria-hidden="true" /></span>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="max-w-md text-sm leading-relaxed text-muted-foreground">{children}</div>}
      {action}
    </div>
  );
}
