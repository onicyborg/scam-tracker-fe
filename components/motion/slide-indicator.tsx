'use client';

import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * A highlight that glides from the previously active item to the newly active one.
 * Render it as a child of the list (the list must be `position: relative`); it follows the
 * child matching `selector`. Until it has measured once, the list keeps its static active style
 * (via `data-slide` on the parent), so there is no flash before hydration.
 */
export function SlideIndicator({ selector = '[aria-selected="true"]', mode = 'fill', className }: {
  selector?: string; mode?: 'fill' | 'underline'; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    const list = bar?.parentElement;
    if (!bar || !list) return;
    let placed = false;
    let watched: Element | null = null;
    const sizes = new ResizeObserver(() => place());
    function place() {
      const target = list!.querySelector<HTMLElement>(selector);
      if (!target) { bar!.style.opacity = '0'; return; }
      const box = list!.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const x = rect.left - box.left - list!.clientLeft + list!.scrollLeft;
      const y = rect.top - box.top - list!.clientTop + list!.scrollTop;
      // The first placement (and re-appearing after being hidden) snaps instead of sliding in from 0,0.
      const snap = !placed || bar!.style.opacity === '0';
      bar!.style.transition = snap ? 'none' : '';
      bar!.style.width = rect.width + 'px';
      bar!.style.height = mode === 'fill' ? rect.height + 'px' : '2px';
      bar!.style.transform = `translate(${x}px, ${mode === 'fill' ? y : y + rect.height + 4}px)`;
      bar!.style.opacity = '1';
      if (snap) void bar!.offsetWidth;
      placed = true;
      list!.dataset.slide = '';
      if (watched !== target) { if (watched) sizes.unobserve(watched); sizes.observe(target); watched = target; }
    }
    place();
    const changes = new MutationObserver(place);
    changes.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-current'] });
    sizes.observe(list);
    window.addEventListener('resize', place);
    return () => { changes.disconnect(); sizes.disconnect(); window.removeEventListener('resize', place); delete list.dataset.slide; };
  }, [selector, mode]);
  return <span ref={ref} aria-hidden="true" data-mode={mode} className={cn('st-slide', className)} style={{ opacity: 0 }} />;
}
