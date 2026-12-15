'use client';

import { useEffect, useRef } from 'react';
import { FileDown, FileText, ImageIcon, Landmark, Network } from 'lucide-react';

const layers = [
  { icon: FileDown, title: 'Dokumen PDF', text: 'Seluruh isi canvas dan sidik jari bukti, siap dibawa ke pihak berwajib.', tone: '#FBBF24' },
  { icon: Network, title: 'Canvas Intelligence', text: 'Komunitas menyambungkan rekening, e-wallet, nomor, dan akun lain milik pelaku.', tone: '#C4B5FD' },
  { icon: Landmark, title: 'Tujuan pembayaran', text: 'Rekening, e-wallet, QRIS, dan nomor pelaku. Langsung bisa dicek orang lain.', tone: '#7DD3FC' },
  { icon: ImageIcon, title: 'Bukti terperiksa', text: 'Dipindai antivirus, metadata foto dihapus, dicatat sidik jari SHA-256-nya.', tone: '#BEF264' },
  { icon: FileText, title: 'Kronologi pelapor', text: 'Cerita dari pelapor terverifikasi yang tampil dengan persona samaran.', tone: '#2DD4BF' },
];

/** Scroll-linked (never pinned) explosion of one report into its layers. Flat list on small screens and reduced motion. */
export function ExplodedReport() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const progress = Math.min(Math.max((innerHeight - box.top) / (innerHeight * 0.9 + box.height * 0.35), 0), 1);
      element.style.setProperty('--p', progress.toFixed(3));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    return () => { removeEventListener('scroll', schedule); removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  }, []);
  return (
    <div ref={ref} className="st-ev" style={{ ['--p' as string]: 0 }}>
      <div className="st-ev-stage" aria-hidden="true">
        <div className="st-ev-stack">
          {layers.map((layer, index) => {
            const depth = layers.length - 1 - index;
            return <div key={layer.title} className="st-ev-layer" style={{ ['--depth' as string]: depth, ['--tone' as string]: layer.tone }}>
              <i className="st-ev-lines" />
              <span className="flex items-center gap-2"><layer.icon className="size-5" />{layer.title}</span>
            </div>;
          })}
        </div>
      </div>
      <ol className="st-ev-legend">
        {[...layers].reverse().map((layer, index) => <li key={layer.title} style={{ ['--i' as string]: index, ['--tone' as string]: layer.tone }}>
          <span className="st-ev-num">{index + 1}</span>
          <div><h3>{layer.title}</h3><p>{layer.text}</p></div>
        </li>)}
      </ol>
    </div>
  );
}
