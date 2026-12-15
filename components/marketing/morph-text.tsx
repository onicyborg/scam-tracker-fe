'use client';

import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

/**
 * Gooey text morph: two layers cross-blur while an SVG threshold filter fuses their shapes,
 * so one word visibly melts into the next. Static first word under reduced motion and before hydration.
 */
export function MorphText({ words, className }: { words: string[]; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const width = Math.max(...words.map(w => w.length));

  useEffect(() => {
    if (reduced || words.length < 2) return;
    let frame = 0, morph = 0, cooldown = 1.6, current = 0, last = performance.now(), paused = false;
    const morphTime = 1.05, holdTime = 2.2;
    const set = (fraction: number) => {
      if (!a.current || !b.current) return;
      const f = Math.max(fraction, 0.0001);
      b.current.style.filter = `blur(${Math.min(8 / f - 8, 100)}px)`;
      b.current.style.opacity = `${Math.pow(f, 0.4) * 100}%`;
      const r = 1 - f;
      a.current.style.filter = `blur(${Math.min(8 / Math.max(r, 0.0001) - 8, 100)}px)`;
      a.current.style.opacity = `${Math.pow(r, 0.4) * 100}%`;
    };
    const show = (i: number) => {
      if (!a.current || !b.current) return;
      a.current.textContent = words[i % words.length];
      b.current.textContent = words[(i + 1) % words.length];
    };
    show(0);
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.1); last = now;
      if (paused) return;
      cooldown -= dt;
      if (cooldown <= 0) {
        morph += dt;
        const fraction = morph / morphTime;
        if (fraction >= 1) {
          current = (current + 1) % words.length; setIndex(current); show(current); morph = 0; cooldown = holdTime;
          if (a.current && b.current) { a.current.style.filter = ''; a.current.style.opacity = '100%'; b.current.style.filter = ''; b.current.style.opacity = '0%'; }
        } else set(fraction);
      }
    };
    const visibility = () => { paused = document.hidden; last = performance.now(); };
    document.addEventListener('visibilitychange', visibility);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', visibility); };
  }, [reduced, words]);

  return (
    <span className={className}>
      <span className="sr-only">{words[index]}</span>
      <span aria-hidden="true" className="st-morph" style={{ minWidth: width * 0.62 + 'em' }}>
        <span ref={a} className="st-morph-word">{words[0]}</span>
        <span ref={b} className="st-morph-word" style={{ opacity: 0 }}>{words[1]}</span>
      </span>
      <svg className="absolute size-0" aria-hidden="true" focusable="false">
        <defs><filter id="st-threshold"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 255 -140" /></filter></defs>
      </svg>
    </span>
  );
}
