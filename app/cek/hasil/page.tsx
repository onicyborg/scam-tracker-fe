import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/workspace-shell';
import { sessionProfile } from '@/lib/account-session';
import Link from 'next/link';
import { BrandLink } from '@/components/brand-link';
import { CheckerResultView } from './result';
import '../../landing.css';

export const metadata: Metadata = {
  title: 'Hasil pengecekan | ScamTracker',
  robots: { index: false, follow: false },
};

export default async function ResultPage() {
  const form = <section className="mx-auto w-full max-w-xl space-y-4 rounded-xl border bg-card p-5 sm:p-7"><CheckerResultView /></section>;
  const profile = await sessionProfile();
  if (profile) return <WorkspaceShell staffRole={profile.staffRole}>{form}</WorkspaceShell>;
  return (
    <main className="mx-auto grid w-full max-w-xl gap-6 p-5 sm:p-10">
      <header className="flex items-center justify-between gap-2">
        <BrandLink />
        <Link className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline" href="/">Beranda</Link>
      </header>
      {form}
    </main>
  );
}
