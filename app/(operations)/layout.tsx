import { sessionProfile } from '@/lib/account-session';
import { WorkspaceShell } from '@/components/workspace-shell';
import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { BrandLink } from '@/components/brand-link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function OperationsLayout({ children }: { children: ReactNode }) {
  const profile = await sessionProfile();
  if (profile) return <WorkspaceShell staffRole={profile.staffRole}>{children}</WorkspaceShell>;
  return <div className="min-h-svh">
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <BrandLink />
        <nav aria-label="Area akun" className="flex flex-wrap items-center gap-1">
          <Button asChild variant="ghost" className="min-h-11 md:min-h-9"><Link href="/dashboard">Laporan saya</Link></Button>
          <Button asChild variant="ghost" className="min-h-11 md:min-h-9"><Link href="/notifikasi">Notifikasi</Link></Button>
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">{children}</main>
  </div>;
}
