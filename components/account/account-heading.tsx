import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function AccountHeading({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <header className="account-heading">
      <span className="account-icon"><Icon size={22} aria-hidden="true" /></span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}
