'use client';

import { useEffect } from 'react';
import type Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/** The landing page's Lenis instance while it is mounted, so in-page links can glide with it instead of fighting it. */
export const smoothScroll: { current: Lenis | null } = { current: null };

type From = Record<string, number | string>;
/** Entrance per `data-reveal` value. Only transform, opacity and clip-path move. */
const variants: Record<string, From> = {
  up: { y: 48, opacity: 0 },
  left: { x: -64, opacity: 0 },
  right: { x: 64, opacity: 0 },
  zoom: { scale: 0.9, y: 32, opacity: 0 },
  pop: { y: 56, scale: 0.94, rotationX: -14, transformPerspective: 900, transformOrigin: '50% 100%', opacity: 0 },
  wipe: { clipPath: 'inset(0 0 100% 0 round 18px)', y: 24, opacity: 0 },
};

/**
 * Smooth scrolling (Lenis) and scroll-triggered entrances (GSAP) for the marketing page only.
 * Loaded after hydration; with reduced motion nothing loads and the CSS reveal fallback stays in charge.
 * The hero copy and the checker are never hidden or moved by an entrance, so the first view stays usable at once.
 */
export function LandingMotion() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let disposed = false;
    let cleanup = () => {};
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('gsap/SplitText'), import('lenis')]).then(
      ([{ gsap }, { ScrollTrigger }, { SplitText }, { default: LenisClass }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger, SplitText);
        const root = document.querySelector<HTMLElement>('.st-landing');
        if (!root) return;

        // Smooth scrolling and scroll-scrubbed parallax only where there is a mouse. On touch screens native
        // momentum scrolling is already smooth, and per-frame scrubbing of large blurred layers makes iPhones stutter.
        const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
        const lenis = fine ? new LenisClass({ autoRaf: false, lerp: 0.11, wheelMultiplier: 0.95 }) : null;
        smoothScroll.current = lenis;
        const tick = (time: number) => lenis?.raf(time * 1000);
        if (lenis) {
          lenis.on('scroll', ScrollTrigger.update);
          gsap.ticker.add(tick);
          gsap.ticker.lagSmoothing(0);
        }

        const ctx = gsap.context(() => {
          root.classList.add('st-motion');
          // Elements the CSS fallback already showed stay as they are.
          const pending = gsap.utils.toArray<HTMLElement>('.st-reveal:not([data-visible="true"])', root);
          for (const el of pending) gsap.set(el, variants[el.dataset.reveal ?? 'up'] ?? variants.up);

          // Section headings: lines rise out of a mask, then the rest of the block follows.
          const headings = new Map<HTMLElement, SplitText>();
          for (const el of pending) {
            const title = el.querySelector<HTMLElement>(':scope > h2');
            if (title) headings.set(el, SplitText.create(title, { type: 'lines', mask: 'lines', linesClass: 'st-line', aria: 'auto' }));
          }

          ScrollTrigger.batch(pending, {
            start: 'top 86%', once: true,
            onEnter: batch => (batch as HTMLElement[]).forEach((el, i) => {
              const kind = el.dataset.reveal ?? 'up';
              const delay = i * 0.1;
              gsap.to(el, {
                x: 0, y: 0, scale: 1, rotationX: 0, opacity: 1, ...(kind === 'wipe' ? { clipPath: 'inset(0 0 0% 0 round 18px)' } : {}),
                duration: kind === 'pop' ? 0.95 : 1, ease: kind === 'pop' ? 'back.out(1.5)' : 'power3.out', delay, overwrite: true,
                onComplete() { gsap.set(el, { clearProps: 'transform,clipPath,transformPerspective,transformOrigin' }); },
              });
              const split = headings.get(el);
              if (split) gsap.from(split.lines, { yPercent: 110, duration: 0.9, ease: 'power4.out', stagger: 0.09, delay: delay + 0.05, onComplete: () => split.revert() });
              const marker = el.querySelector(':scope > span');
              if (el.tagName === 'LI' && marker) gsap.from(marker, { scale: 0.3, rotation: -20, opacity: 0, duration: 0.7, ease: 'back.out(2.2)', delay: delay + 0.15 });
            }),
          });

          if (!fine || !lenis) return;
          // Depth while scrolling: glows drift, the hero copy and its floating chips ease away at different speeds.
          // Blobs already run a CSS transform animation, so the scroll drift goes through the separate `translate` property (CSS variables).
          const drift = (target: string, px: string, py: string) => gsap.to(target, { '--px': px, '--py': py, ease: 'none', scrollTrigger: { trigger: '.st-hero', start: 'top top', end: 'bottom top', scrub: true } });
          drift('.st-hero .st-blob.b1', '-10%', '40%');
          drift('.st-hero .st-blob.b2', '12%', '-30%');
          drift('.st-hero .st-blob.b3', '0%', '25%');
          gsap.to('.st-floating', { y: -90, ease: 'none', scrollTrigger: { trigger: '.st-hero', start: 'top top', end: 'bottom top', scrub: true } });
          gsap.to('.st-hero-copy', { y: -40, opacity: 0.35, ease: 'none', scrollTrigger: { trigger: '.st-hero', start: '15% top', end: 'bottom top', scrub: true } });
          // The wave divider rises a little as it comes in; the CTA glows breathe with the scroll.
          gsap.from('.st-wave', { scaleY: 0.2, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.st-wave', start: 'top bottom', end: 'top 60%', scrub: true } });
          gsap.to('.st-cta .st-blob', { '--py': '-20%', ease: 'none', scrollTrigger: { trigger: '.st-cta', start: 'top bottom', end: 'bottom top', scrub: true } });
          // The provider strip speeds up with scroll velocity, then settles back.
          const track = root.querySelector<HTMLElement>('.st-marquee-track');
          const marquee = track?.getAnimations()[0];
          if (marquee) lenis.on('scroll', ({ velocity }: { velocity: number }) => {
            marquee.playbackRate = 1 + Math.min(4, Math.abs(velocity) / 6);
          });
        }, root);

        ScrollTrigger.refresh();
        cleanup = () => {
          ctx.revert();
          root.classList.remove('st-motion');
          gsap.ticker.remove(tick);
          lenis?.destroy();
          smoothScroll.current = null;
        };
      },
    ).catch(() => undefined);
    return () => { disposed = true; cleanup(); };
  }, []);
  return null;
}
