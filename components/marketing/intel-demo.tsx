'use client';

import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

type DemoNode = { id: string; x: number; y: number; kind: string; label: string; color: string; parent?: string; relation?: string; proposed?: boolean };
const nodes: DemoNode[] = [
  { id: 'r', x: 40, y: 170, kind: 'LAPORAN', label: 'Toko HP fiktif', color: '#2DD4BF' },
  { id: 'b', x: 300, y: 70, kind: 'REKENING', label: 'Bank •••• 4417', color: '#7DD3FC', parent: 'r', relation: 'tujuan transfer' },
  { id: 'p', x: 300, y: 270, kind: 'NOMOR WA', label: '+62 812 •••• 019', color: '#BEF264', parent: 'r', relation: 'menghubungi korban' },
  { id: 'w', x: 560, y: 20, kind: 'E-WALLET', label: 'DANA •••• 8821', color: '#C4B5FD', parent: 'b', relation: 'dana dipindah', proposed: true },
  { id: 's', x: 560, y: 160, kind: 'INSTAGRAM', label: '@gadget.murah.id', color: '#F0ABFC', parent: 'p', relation: 'akun yang sama' },
  { id: 'l', x: 560, y: 300, kind: 'LOKASI', label: 'Kota Medan', color: '#5EEAD4', parent: 'p', relation: 'lokasi penarikan' },
];
const W = 200, H = 64;

/** Synthetic investigation graph: pieces of information appear one by one and a proposal morphs into an approved item. */
export function IntelDemo() {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(nodes.length + 1);
  useEffect(() => {
    if (reduced || !ref.current) { setStep(nodes.length + 1); return; }
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setStep(0);
      let i = 0;
      const next = () => { i++; setStep(i); if (i <= nodes.length) timer = window.setTimeout(next, i === nodes.length ? 1600 : 650); };
      timer = window.setTimeout(next, 300);
    }, { threshold: 0.45 });
    observer.observe(ref.current);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, [reduced]);
  const approved = step > nodes.length;
  return (
    <div ref={ref} className="st-demo">
      <span className="st-demo-tag">Contoh data</span>
      <svg viewBox="0 0 780 380" role="img" aria-label="Contoh canvas: laporan terhubung ke rekening dan nomor WhatsApp, lalu ke e-wallet, akun Instagram, dan lokasi.">
        <defs>
          <marker id="st-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#3b6476" /></marker>
          <radialGradient id="st-node-glow"><stop offset="0%" stopColor="#2DD4BF" stopOpacity=".35" /><stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" /></radialGradient>
        </defs>
        {nodes.map((node, index) => {
          const parent = nodes.find(n => n.id === node.parent);
          if (!parent) return null;
          const x1 = parent.x + W, y1 = parent.y + H / 2, x2 = node.x, y2 = node.y + H / 2, mx = (x1 + x2) / 2;
          const dashed = node.proposed && !approved;
          return <g key={'e' + node.id} className="st-demo-edge" data-on={step > index} data-dashed={dashed}>
            <path d={`M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2 - 4} ${y2}`} pathLength={1} markerEnd="url(#st-arrow)" />
            <text x={mx} y={(y1 + y2) / 2 - 6} textAnchor="middle">{node.relation}</text>
          </g>;
        })}
        {nodes.map((node, index) => {
          const dashed = node.proposed && !approved;
          return <g key={node.id} className="st-demo-node" data-on={step > index} style={{ ['--c' as string]: dashed ? '#FBBF24' : node.color, ['--d' as string]: index }}>
            {node.id === 'r' && <circle cx={node.x + W / 2} cy={node.y + H / 2} r="120" fill="url(#st-node-glow)" />}
            <rect x={node.x} y={node.y} width={W} height={H} rx="12" strokeDasharray={dashed ? '7 6' : undefined} />
            <text x={node.x + 14} y={node.y + 24} className="kind">{node.kind}{node.proposed ? (approved ? ' · DISETUJUI' : ' · USULAN') : ''}</text>
            <text x={node.x + 14} y={node.y + 46} className="label">{node.label}</text>
          </g>;
        })}
      </svg>
    </div>
  );
}
