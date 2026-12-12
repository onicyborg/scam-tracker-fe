import { hasActiveSession } from '@/lib/account-session';
import { WorkspaceShell } from '@/components/workspace-shell';
import Link from 'next/link';
import { BrandLink } from '@/components/brand-link';
import { Button } from '@/components/ui/button';

export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  if (await hasActiveSession()) return <WorkspaceShell>{children}</WorkspaceShell>;
  return <div className="reports-shell min-h-svh">
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <BrandLink />
        <nav aria-label="Komunitas" className="flex flex-wrap items-center gap-1">
          <Button asChild variant="ghost"><Link href="/forum">Forum</Link></Button>
          <Button asChild variant="ghost"><Link href="/peta">Peta</Link></Button>
          <Button asChild variant="ghost"><Link href="/kasus">Kasus saya</Link></Button>
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
  </div>;
}
