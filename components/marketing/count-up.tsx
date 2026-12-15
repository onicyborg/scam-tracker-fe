'use client';

import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

const format = new Intl.NumberFormat('id-ID');

export function LiveStats() {
  const [stats, setStats] = useState<{ reports: number; intel: number; districts: number }>();
  useEffect(() => { fetch('/api/v1/stats').then(r => r.ok ? r.json() : null).then(setStats).catch(() => undefined); }, []);
  const items = [
    { label: 'Laporan publik', value: stats?.reports },
    { label: 'Informasi di canvas', value: stats?.intel },
    { label: 'Kota & kabupaten terpantau', value: stats?.districts ?? 514 },
    { label: 'Biaya untuk mengecek', value: 0, prefix: 'Rp' },
  ];
  return (
    <dl className="st-stats">
      {items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.prefix}{item.value === undefined ? '–' : <CountUp to={item.value} />}</dd></div>)}
    </dl>
  );
}

function CountUp({ to }: { to: number }) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(to);
  useEffect(() => {
    if (reduced || !ref.current || to === 0) { setValue(to); return; }
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min((now - start) / 1400, 1);
        setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      setValue(0);
      frame = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    observer.observe(ref.current);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [reduced, to]);
  return <span ref={ref} className="tabular-nums">{format.format(value)}</span>;
}
