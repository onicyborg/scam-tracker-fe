import type { ReactNode } from 'react';

/** Re-mounts on every route change inside the app, so each new page eases in. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="st-page-enter">{children}</div>;
}
