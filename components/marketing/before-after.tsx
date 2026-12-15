'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';

export function BeforeAfter({ before, after, label }: { before: ReactNode; after: ReactNode; label: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="st-ba" style={{ '--split': `${pos}%` } as CSSProperties}>
      <div className="st-ba-layer">{before}</div>
      <div className="st-ba-layer st-ba-after">{after}</div>
      <span className="st-ba-handle" aria-hidden="true"><span>⇆</span></span>
      <input className="st-ba-range" type="range" min={0} max={100} step={1} value={pos} onChange={e => setPos(Number(e.target.value))} aria-label={label} />
    </div>
  );
}
