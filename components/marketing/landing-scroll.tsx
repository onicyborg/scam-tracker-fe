'use client';

import { useEffect } from 'react';

export function LandingScroll() {
  useEffect(() => {
    const eligible = window.matchMedia('(pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)');
    let dispose: (() => void) | undefined;

    function update() {
      dispose?.();
      dispose = undefined;
      if (!eligible.matches) return;
      let cancelled = false;
      let destroy: (() => void) | undefined;
      const start = () => {
        void import('lenis').then(({ default: Lenis }) => {
          if (cancelled) return;
          const scroll = new Lenis({ autoRaf: true, anchors: false, syncTouch: false, lerp: 0.16, stopInertiaOnNavigate: true });
          destroy = () => scroll.destroy();
        }).catch(() => { /* Native scrolling remains available. */ });
      };
      const idleSupported = typeof window.requestIdleCallback === 'function';
      const startId = idleSupported
        ? window.requestIdleCallback(start, { timeout: 1500 })
        : window.setTimeout(start, 450);
      dispose = () => {
        cancelled = true;
        if (idleSupported) window.cancelIdleCallback(startId);
        else window.clearTimeout(startId);
        destroy?.();
      };
    }

    update();
    eligible.addEventListener('change', update);
    return () => {
      eligible.removeEventListener('change', update);
      dispose?.();
    };
  }, []);

  return null;
}
