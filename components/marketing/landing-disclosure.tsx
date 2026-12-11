'use client';

import type { ReactNode, ToggleEvent } from 'react';

export function LandingDisclosure({ children, group }: { children: ReactNode; group?: string }) {
  async function animateDetails(event: ToggleEvent<HTMLDetailsElement>) {
    const details = event.currentTarget;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!details.open || preference.matches) return;
    const content = details.querySelector('p');
    if (!content) return;

    try {
      const { animate } = await import('motion/mini');
      if (!details.open || !details.isConnected || preference.matches) return;
      animate(content, { opacity: [0.72, 1], transform: ['translateY(5px)', 'translateY(0)'] }, { duration: 0.18, ease: 'easeOut' });
    } catch {
      // Native details remains usable if the animation cannot load.
    }
  }

  return <details className="landing-disclosure" name={group} onToggle={animateDetails}>{children}</details>;
}
