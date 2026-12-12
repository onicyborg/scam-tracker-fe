import { sessionProfile } from '@/lib/account-session';
import { WorkspaceShell } from '@/components/workspace-shell';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLink } from '@/components/brand-link';
import './account.css';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const profile = await sessionProfile();
  if (profile) return <WorkspaceShell staffRole={profile.staffRole}>{children}</WorkspaceShell>;
  return (
    <div className="account-shell">
      <header className="account-topbar">
        <div className="account-container">
          <BrandLink />
          <Link className="account-back" href="/"><ArrowLeft size={16} aria-hidden="true" /> Beranda</Link>
        </div>
      </header>
      <main className="account-container account-content">
        <div className="account-access-art">
          <div className="account-shield" aria-hidden="true"><ShieldCheck strokeWidth={1.2} /></div>
          <div>
            <p>Kelola keamanan akunmu.</p>
            <span><LockKeyhole size={16} aria-hidden="true" /> Email dan nomor WhatsApp bersifat privat.</span>
          </div>
        </div>
        <div className="account-surface">{children}</div>
      </main>
    </div>
  );
}
