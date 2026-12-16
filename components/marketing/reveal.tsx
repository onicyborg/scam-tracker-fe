'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Adds data-visible once the element scrolls into view; CSS handles the (reduced-motion aware) entrance. */
export function Reveal({ children, className, as: Tag = 'div', delay = 0, variant }: {
  children: ReactNode; className?: string; as?: 'div' | 'section' | 'li' | 'article'; delay?: number;
  /** Entrance used by LandingMotion when motion is allowed: up (default), left, right, zoom, pop, wipe. */
  variant?: 'up' | 'left' | 'right' | 'zoom' | 'pop' | 'wipe';
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    // LandingMotion (GSAP) takes over when it is running.
    if (!element || element.closest('.st-motion')) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { element.dataset.visible = 'true'; observer.disconnect(); } }, { threshold: 0.18 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <Tag ref={ref as never} data-reveal={variant} className={'st-reveal ' + (className ?? '')} style={{ ['--delay' as string]: delay + 'ms' }}>{children}</Tag>;
}

/** Pointer-following glow for cards (fine pointers only; CSS hides it elsewhere). */
export function SpotlightGroup({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const card of element.querySelectorAll<HTMLElement>('[data-spotlight]')) {
          const box = card.getBoundingClientRect();
          card.style.setProperty('--mx', event.clientX - box.left + 'px');
          card.style.setProperty('--my', event.clientY - box.top + 'px');
        }
      });
    };
    element.addEventListener('pointermove', move);
    return () => { element.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
