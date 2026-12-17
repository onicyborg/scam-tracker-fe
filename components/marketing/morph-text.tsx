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
    const morphTime = 1050, holdTime = 2200;
    let frame = 0, timer = 0, current = 0;
    const show = (i: number) => {
      if (!a.current || !b.current) return;
      a.current.textContent = words[i % words.length];
      b.current.textContent = words[(i + 1) % words.length];
    };
    // Touch devices (iPhone above all) render SVG filters and animated blur on the CPU: there the word swaps with a
    // short compositor-only fade instead of the gooey morph, and nothing runs between swaps.
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const swap = () => {
        current = (current + 1) % words.length; setIndex(current);
        if (a.current) { a.current.textContent = words[current]; a.current.animate([{ opacity: 0, transform: 'translateY(.15em)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' }); }
        timer = window.setTimeout(swap, 3200);
      };
      timer = window.setTimeout(swap, 3200);
      return () => clearTimeout(timer);
    }
    const set = (fraction: number) => {
      if (!a.current || !b.current) return;
      const f = Math.max(fraction, 0.0001);
      b.current.style.filter = `blur(${Math.min(8 / f - 8, 100)}px)`;
      b.current.style.opacity = `${Math.pow(f, 0.4) * 100}%`;
      const r = 1 - f;
      a.current.style.filter = `blur(${Math.min(8 / Math.max(r, 0.0001) - 8, 100)}px)`;
      a.current.style.opacity = `${Math.pow(r, 0.4) * 100}%`;
    };
    // Frames run only while a morph is in progress; the hold between morphs is a plain timer.
    const morph = () => {
      const begin = performance.now();
      const tick = (now: number) => {
        const fraction = (now - begin) / morphTime;
        if (fraction < 1) { set(fraction); frame = requestAnimationFrame(tick); return; }
        current = (current + 1) % words.length; setIndex(current); show(current);
        if (a.current && b.current) { a.current.style.filter = ''; a.current.style.opacity = '100%'; b.current.style.filter = ''; b.current.style.opacity = '0%'; }
        timer = window.setTimeout(morph, holdTime);
      };
      frame = requestAnimationFrame(tick);
    };
    show(0);
    timer = window.setTimeout(morph, 1600);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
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
