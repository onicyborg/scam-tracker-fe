'use client';

import { Dialog as Primitive } from 'radix-ui';
import { ChevronLeft, ChevronRight, Download, FileText, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { fileUrl } from '@/lib/api';
import { fileSize } from '@/lib/format';
import { cn } from '@/lib/utils';

export type MediaFile = { id: string; name: string; mime: string; size: number };
export const isMedia = (file: MediaFile) => file.mime.startsWith('image/') || file.mime.startsWith('video/');

/**
 * Full-screen viewer for images and video: click or the zoom buttons to enlarge, drag to pan while zoomed,
 * arrow keys or the side buttons to move through the set, and a download link for the original file.
 */
export function Lightbox({ files, index, onIndexChange, onClose }: {
  files: MediaFile[]; index: number | null; onIndexChange(index: number): void; onClose(): void;
}) {
  const open = index !== null && !!files[index];
  const at = index ?? 0;
  const file = open ? files[at] : undefined;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [shown, setShown] = useState(index);
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);
  if (shown !== index) { setShown(index); setZoom(1); setPan({ x: 0, y: 0 }); setFailed(false); }

  const go = (step: number) => { if (open && files.length > 1) onIndexChange((at + step + files.length) % files.length); };
  const zoomTo = (next: number) => { setZoom(Math.min(4, Math.max(1, next))); if (next <= 1) setPan({ x: 0, y: 0 }); };

  function down(event: PointerEvent<HTMLImageElement>) {
    drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLImageElement>) {
    const start = drag.current;
    if (!start || zoom === 1) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) start.moved = true;
    setPan({ x: start.panX + dx / zoom, y: start.panY + dy / zoom });
  }
  function up() {
    const start = drag.current;
    drag.current = null;
    if (start && !start.moved) zoomTo(zoom > 1 ? 1 : 2.5);
  }

  const control = 'grid size-10 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <Primitive.Root open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <Primitive.Portal>
        <Primitive.Overlay className="st-lightbox-overlay fixed inset-0 z-[80] bg-black/90" />
        <Primitive.Content className="st-lightbox fixed inset-0 z-[80] flex flex-col outline-none"
          onKeyDown={event => { if (event.key === 'ArrowRight') go(1); if (event.key === 'ArrowLeft') go(-1); }}>
          <Primitive.Title className="sr-only">{file?.name ?? 'Pratinjau'}</Primitive.Title>
          <Primitive.Description className="sr-only">Gunakan panah kiri dan kanan untuk berpindah berkas.</Primitive.Description>
          {file && <>
            <header className="flex items-center gap-3 px-4 py-3 text-white">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-white/60">{file.size ? fileSize(file.size) : 'Berkas bukti'}{files.length > 1 ? ` · ${at + 1} dari ${files.length}` : ''}</p>
              </div>
              {file.mime.startsWith('image/') && <>
                <button type="button" className={control} onClick={() => zoomTo(zoom - 0.75)} disabled={zoom === 1} aria-label="Perkecil"><ZoomOut className="size-5" /></button>
                <button type="button" className={control} onClick={() => zoomTo(zoom + 0.75)} disabled={zoom === 4} aria-label="Perbesar"><ZoomIn className="size-5" /></button>
              </>}
              <a href={fileUrl(file.id, { download: true })} className={control} aria-label={'Unduh ' + file.name}><Download className="size-5" /></a>
              <Primitive.Close className={control} aria-label="Tutup pratinjau"><X className="size-5" /></Primitive.Close>
            </header>
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 pb-4">
              {failed ? (
                <div className="grid place-items-center gap-3 text-center text-white">
                  <FileText className="size-12 text-white/70" /><p className="text-sm text-white/80">Berkas ini tidak bisa ditampilkan di sini.</p>
                  <a href={fileUrl(file.id, { download: true })} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Unduh berkas</a>
                </div>
              ) : file.mime.startsWith('image/') ? (
                // eslint-disable-next-line @next/next/no-img-element -- authenticated, permission-checked file stream
                <img key={file.id} src={fileUrl(file.id)} alt={file.name} draggable={false} onError={() => setFailed(true)}
                  onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}
                  className={cn('max-h-full max-w-full select-none object-contain transition-transform duration-150 motion-reduce:transition-none',
                    zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')}
                  style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`, touchAction: zoom > 1 ? 'none' : 'auto' }} />
              ) : (
                <video key={file.id} src={fileUrl(file.id)} controls autoPlay playsInline onError={() => setFailed(true)} className="max-h-full max-w-full rounded-lg bg-black" />
              )}
              {files.length > 1 && <>
                <button type="button" className={cn(control, 'absolute left-3 top-1/2 -translate-y-1/2')} onClick={() => go(-1)} aria-label="Sebelumnya"><ChevronLeft className="size-5" /></button>
                <button type="button" className={cn(control, 'absolute right-3 top-1/2 -translate-y-1/2')} onClick={() => go(1)} aria-label="Berikutnya"><ChevronRight className="size-5" /></button>
              </>}
            </div>
            {files.length > 1 && <nav className="flex justify-center gap-2 overflow-x-auto px-4 pb-4" aria-label="Berkas lain">
              {files.map((other, i) => <button key={other.id} type="button" onClick={() => onIndexChange(i)} aria-label={other.name} aria-current={i === at}
                className={cn('size-14 shrink-0 overflow-hidden rounded-md border-2 bg-white/5', i === at ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100')}>
                {other.mime.startsWith('image/')
                  // eslint-disable-next-line @next/next/no-img-element -- authenticated thumbnail
                  ? <img src={fileUrl(other.id, { thumb: true })} alt="" className="size-full object-cover" loading="lazy" />
                  : <video src={fileUrl(other.id) + '#t=0.5'} preload="metadata" muted className="size-full object-cover" />}
              </button>)}
            </nav>}
          </>}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
