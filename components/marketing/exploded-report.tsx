'use client';

import { useEffect, useRef, useState } from 'react';
import { ClipboardCheck, FileText, Layers3, ListOrdered } from 'lucide-react';
import type { gsap } from 'gsap';

const plates = [FileText, ListOrdered, ClipboardCheck, Layers3];
const motionQuery = '(min-width: 840px) and (prefers-reduced-motion: no-preference)';

export function ExplodedReport() {
  const stage = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [available, setAvailable] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const element = stage.current;
    if (!element || !('IntersectionObserver' in window) || !CSS.supports('transform-style', 'preserve-3d')) return;

    const media = window.matchMedia(motionQuery);
    let cleanup: (() => void) | undefined;

    function update() {
      cleanup?.();
      cleanup = undefined;
      if (!media.matches) return;
      let cancelled = false;
      let context: gsap.Context | undefined;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        void import('gsap').then(({ gsap }) => {
          if (cancelled || !element) return;
          context = gsap.context(() => {
            timeline.current = gsap.timeline({ paused: true }).to('[data-report-layer]', {
              z: (index: number) => (1.5 - index) * 82,
              duration: 0.72,
              ease: 'power3.inOut',
            });
          }, element);
          timeline.current?.play();
          setExpanded(true);
          setAvailable(true);
        }).catch(() => { /* The static diagram and full report steps remain usable. */ });
      }, { threshold: 0.4 });

      if (element) observer.observe(element);
      cleanup = () => {
        cancelled = true;
        observer.disconnect();
        context?.revert();
        timeline.current = null;
      };
    }

    function onPreferenceChange() {
      setAvailable(false);
      setExpanded(false);
      update();
    }

    update();
    media.addEventListener('change', onPreferenceChange);
    return () => {
      media.removeEventListener('change', onPreferenceChange);
      cleanup?.();
    };
  }, []);

  function toggleLayers() {
    const next = !expanded;
    if (next) timeline.current?.play();
    else timeline.current?.reverse();
    setExpanded(next);
  }

  return (
    <div className="report-visual" ref={stage}>
      <div className="report-canvas" aria-hidden="true">
        <div className="report-stack">
          {plates.map((Icon, index) => (
            <div key={index} className="report-layer" data-report-layer style={{ transform: `translateZ(${(1.5 - index) * 10}px)` }}>
              <span className="report-layer-icon"><Icon size={29} strokeWidth={1.7} /></span>
              <span className="report-layer-marks"><i /><i /><i /></span>
            </div>
          ))}
        </div>
      </div>
      <div className="report-visual-actions">
        {available && (
          <button type="button" className="report-toggle" onClick={toggleLayers}>
            {expanded ? 'Satukan lapisan' : 'Pisahkan lapisan'}
          </button>
        )}
      </div>
    </div>
  );
}
