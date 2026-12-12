import { hasActiveSession } from '@/lib/account-session';
import { WorkspaceShell } from '@/components/workspace-shell';
import Link from 'next/link';
import { Files, FolderOpen, ShieldCheck } from 'lucide-react';
import { BrandLink } from '@/components/brand-link';
import { Button } from '@/components/ui/button';
import './reports.css';

export default async function ReportLayout({ children }: { children: React.ReactNode }) {
  if (await hasActiveSession()) return <WorkspaceShell>{children}</WorkspaceShell>;
  return (
    <div className="reports-shell min-h-svh">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-1 px-4 py-2 sm:px-6">
          <BrandLink />
          <nav className="flex max-w-full flex-wrap items-center gap-1" aria-label="Area akun">
            <Button asChild variant="secondary" className="h-11 md:h-9">
              <Link href="/dashboard"><Files aria-hidden="true" />Laporan saya</Link>
            </Button>
            <Button asChild variant="ghost" className="h-11 md:h-9">
              <Link href="/akun/keamanan"><ShieldCheck aria-hidden="true" />Keamanan akun</Link>
            </Button>
            <Button asChild variant="ghost" className="h-11 md:h-9"><Link href="/kasus"><FolderOpen aria-hidden="true" />Kasus</Link></Button>
            <Button asChild variant="ghost" className="h-11 md:h-9"><Link href="/notifikasi">Notifikasi</Link></Button>
            <Button asChild variant="ghost" className="h-11 md:h-9"><Link href="/forum">Forum</Link></Button>
            <Button asChild variant="ghost" className="h-11 md:h-9"><Link href="/peta">Peta</Link></Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-8 sm:px-6 sm:pt-6">{children}</main>
    </div>
  );
}
