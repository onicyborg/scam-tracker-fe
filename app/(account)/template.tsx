import type { ReactNode } from 'react';

/** Re-mounts on every route change inside the account pages, so each new page eases in. */
export default function AccountTemplate({ children }: { children: ReactNode }) {
  return <div className="st-page-enter">{children}</div>;
}
