import { ArrowLeft, EyeOff, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLink } from '@/components/brand-link';
import '@/components/account/account.css';

export default function AccountLayout({ children }: { children: ReactNode }) {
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
            <p>Lawan penipuan bersama, tanpa membuka identitasmu.</p>
            <span><EyeOff size={16} aria-hidden="true" /> Publik hanya melihat persona samaranmu. Email, WhatsApp, dan data diri tetap privat.</span>
          </div>
        </div>
        <div className="account-surface">{children}</div>
      </main>
    </div>
  );
}
