'use client';

import { useEffect, useRef } from 'react';
import { ClipboardCheck, FileText, Layers3, ListOrdered } from 'lucide-react';
import type { gsap } from 'gsap';

const plates = [FileText, ListOrdered, ClipboardCheck, Layers3];
const motionQuery = '(min-width: 840px) and (prefers-reduced-motion: no-preference)';

export function ExplodedReport() {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element || !('IntersectionObserver' in window) || !CSS.supports('transform-style', 'preserve-3d')) return;
    const diagram = element;
    const media = window.matchMedia(motionQuery);
    let cleanup: (() => void) | undefined;

    function update() {
      cleanup?.();
      cleanup = undefined;
      if (!media.matches) return;

      let cancelled = false;
      let context: gsap.Context | undefined;
      let separation: gsap.core.Tween | undefined;
      let frame: number | undefined;
      let previousProgress: number | undefined;

      function syncWithScroll() {
        frame = undefined;
        const viewport = window.innerHeight;
        const top = diagram.getBoundingClientRect().top;
        const progress = Math.max(0, Math.min(1, (viewport * 0.94 - top) / (viewport * 0.62)));
        if (progress !== previousProgress) separation?.progress(progress);
        previousProgress = progress;
      }

      function scheduleRender() {
        frame ??= requestAnimationFrame(syncWithScroll);
      }

      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();

        void import('gsap').then(({ gsap }) => {
          if (cancelled) return;
          context = gsap.context(() => {
            separation = gsap.to('[data-report-layer]', {
              z: (index: number) => (1.5 - index) * 82,
              paused: true,
              ease: 'none',
            });
          }, diagram);
          syncWithScroll();
          window.addEventListener('scroll', scheduleRender, { passive: true });
          window.addEventListener('resize', scheduleRender);
        }).catch(() => { /* A failed animation leaves the report steps readable. */ });
      }, { rootMargin: '160px 0px' });

      observer.observe(diagram);
      cleanup = () => {
        cancelled = true;
        observer.disconnect();
        window.removeEventListener('scroll', scheduleRender);
        window.removeEventListener('resize', scheduleRender);
        if (frame !== undefined) cancelAnimationFrame(frame);
        context?.revert();
      };
    }

    update();
    media.addEventListener('change', update);
    return () => {
      media.removeEventListener('change', update);
      cleanup?.();
    };
  }, []);

  return (
    <div className="report-visual" ref={stage} aria-hidden="true">
      <div className="report-stack">
        {plates.map((Icon, index) => (
          <div key={index} className="report-layer" data-report-layer style={{ transform: `translateZ(${(1.5 - index) * 10}px)` }}>
            <span className="report-layer-icon"><Icon size={29} strokeWidth={1.7} /></span>
            <span className="report-layer-marks"><i /><i /><i /></span>
          </div>
        ))}
      </div>
    </div>
  );
}
