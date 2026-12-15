'use client';

import { useEffect, useState } from 'react';
import { EyeOff, Lock } from 'lucide-react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

/** Morphs between what the public sees (persona) and what stays sealed in the vault. */
export function PersonaMorph() {
  const reduced = usePrefersReducedMotion();
  const [vault, setVault] = useState(false);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (reduced || !auto) return;
    const id = setInterval(() => setVault(v => !v), 3200);
    return () => clearInterval(id);
  }, [reduced, auto]);
  return (
    <div className="st-persona" data-vault={vault}>
      <div className="st-persona-card">
        <div className="st-persona-face" aria-hidden={vault}>
          <svg viewBox="0 0 7 7" className="st-persona-avatar" aria-hidden="true"><rect width="7" height="7" fill="#3A2C0C" />
            {[[1, 1], [5, 1], [2, 2], [4, 2], [3, 3], [1, 4], [5, 4], [2, 5], [3, 5], [4, 5]].map(([x, y]) => <rect key={x + '-' + y} x={x} y={y} width="1.02" height="1.02" fill="#FBBF24" />)}</svg>
          <div><p className="st-persona-name">@kucing-oren</p><p className="st-persona-meta">Pelapor · 3 laporan · 12 informasi disetujui</p></div>
        </div>
        <div className="st-persona-vault" aria-hidden={!vault}>
          <p><Lock className="size-4" /> Brankas identitas terenkripsi</p>
          <dl>{[['Nama', 'R••••• S••••'], ['WhatsApp', '+62 8•• •••• ••21'], ['Lahir', '•• ••• 19••']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div>
      <div className="st-persona-switch" role="group" aria-label="Tampilan contoh">
        <button type="button" aria-pressed={!vault} onClick={() => { setAuto(false); setVault(false); }}>Dilihat publik</button>
        <button type="button" aria-pressed={vault} onClick={() => { setAuto(false); setVault(true); }}><EyeOff className="size-3.5" /> Tersimpan privat</button>
      </div>
    </div>
  );
}
