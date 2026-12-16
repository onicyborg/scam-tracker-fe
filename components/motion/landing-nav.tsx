'use client';

import { useEffect, useRef, useState } from 'react';
import { SlideIndicator } from './slide-indicator';
import { smoothScroll } from '@/components/marketing/landing-motion';

const sections = [['fitur', 'Fitur'], ['intelligence', 'Intelligence'], ['cara-kerja', 'Cara kerja'], ['privasi', 'Privasi'], ['faq', 'FAQ']] as const;

const ease = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Time-based eased scroll, so every browser takes the same 0.4-0.9 s regardless of frame rate. */
function glideTo(target: HTMLElement) {
  const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const start = window.scrollY;
  const end = Math.max(0, Math.min(target.getBoundingClientRect().top + start - offset, document.documentElement.scrollHeight - innerHeight));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { window.scrollTo({ top: end, behavior: 'instant' }); return; }
  // With Lenis running, let it glide so the two never fight over the scroll position.
  if (smoothScroll.current) { smoothScroll.current.scrollTo(end, { duration: Math.min(1.2, Math.max(0.6, Math.abs(end - start) / 1800)) }); return; }
  const duration = Math.min(900, Math.max(400, Math.abs(end - start) * .25));
  const began = performance.now();
  let cancelled = false;
  const stop = () => { cancelled = true; };
  // Any user scroll input takes over immediately.
  window.addEventListener('wheel', stop, { once: true, passive: true });
  window.addEventListener('touchstart', stop, { once: true, passive: true });
  function frame(now: number) {
    if (cancelled) return;
    const progress = Math.min(1, (now - began) / duration);
    window.scrollTo({ top: start + (end - start) * ease(progress), behavior: 'instant' });
    if (progress < 1) requestAnimationFrame(frame);
    else { window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); }
  }
  requestAnimationFrame(frame);
}

/** Landing section links: eased scroll for every in-page link, plus an underline that follows the section in view. */
export function LandingNav() {
  const [active, setActive] = useState<string>();
  const pinnedUntil = useRef(0);
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const target = link && document.getElementById(decodeURIComponent(link.getAttribute('href')!.slice(1)));
      if (!target) return;
      event.preventDefault();
      history.pushState(null, '', '#' + target.id);
      glideTo(target);
      // Move keyboard focus with the view, without a second jump.
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
      if (Date.now() < pinnedUntil.current) return;
      setActive(sections.find(([id]) => seen.get(id))?.[0]);
    }, { rootMargin: '-35% 0px -55% 0px' });
    for (const [id] of sections) { const el = document.getElementById(id); if (el) observer.observe(el); }
    return () => observer.disconnect();
  }, []);
  return (
    <nav aria-label="Bagian halaman" className="st-nav-links">
      <SlideIndicator selector='[aria-current="location"]' mode="underline" />
      {sections.map(([id, label]) => (
        <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}
          // Jump the underline straight to the clicked link instead of sweeping across every section on the way.
          onClick={() => { setActive(id); pinnedUntil.current = Date.now() + 900; }}>{label}</a>
      ))}
    </nav>
  );
}
