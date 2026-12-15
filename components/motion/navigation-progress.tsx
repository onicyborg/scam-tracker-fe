'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Thin top bar that starts the moment an internal link is clicked and completes when the new route renders. */
export function NavigationProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) { setSeen(pathname); if (state === 'loading') setState('done'); }

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setState('loading');
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (state === 'idle') return;
    // "done" fades out; "loading" gives up quietly if the navigation never lands (e.g. it was cancelled).
    const timer = window.setTimeout(() => setState('idle'), state === 'done' ? 450 : 10_000);
    return () => window.clearTimeout(timer);
  }, [state]);

  return <div className="st-progress" data-state={state} aria-hidden="true" />;
}
