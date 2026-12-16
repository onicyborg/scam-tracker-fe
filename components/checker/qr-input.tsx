'use client';

import { useEffect, useId, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Camera, CheckCircle2, ClipboardPaste, ImageUp, Loader2, RefreshCw, X } from 'lucide-react';
import { MAX_QRIS_BYTES, parseQris } from '@/contracts/qris-v1';
import { cn } from '@/lib/utils';
import { qrImageTypes, readQr, readQrImage } from './read-qr';

/** `onImage` receives the picture a code was read from (file, paste or camera frame), or null when the code came from text or was cleared. */
export function QrInput({ payload, selectPayload, onImage, readyLabel = 'QRIS terbaca, siap dicek', candidatesLabel = 'Pilih kode yang ingin diperiksa' }: {
  payload: string; selectPayload: (value: string) => void; onImage?: (image: Blob | null) => void; readyLabel?: string; candidatesLabel?: string;
}) {
  const uid = useId();
  const video = useRef<HTMLVideoElement>(null);
  const generation = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number>(undefined);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ url: string; name: string }>();
  const [dragging, setDragging] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => () => { if (preview?.url.startsWith('blob:')) URL.revokeObjectURL(preview.url); }, [preview]);

  useEffect(() => () => {
    generation.current++;
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
  }, []);

  function stop() {
    generation.current++;
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCamera(false);
    setBusy(false);
  }

  function accept(codes: string[]) {
    setCandidates(codes);
    selectPayload(codes.length === 1 ? codes[0] : '');
  }

  function clear() {
    stop();
    setPreview(undefined);
    setCandidates([]);
    setError('');
    selectPayload('');
    onImage?.(null);
  }

  async function readImage(image: Blob) {
    stop();
    setPreview({ url: URL.createObjectURL(image), name: image instanceof File ? image.name : 'Gambar dari clipboard' });
    const attempt = generation.current;
    setCandidates([]);
    selectPayload('');
    setError('');
    setBusy(true);
    try {
      const codes = await readQrImage(image);
      if (generation.current !== attempt) return;
      accept(codes);
      onImage?.(codes.length ? image : null);
      if (!codes.length) setError('Kode QR tidak terbaca. Coba foto yang lebih jelas.');
    } catch (cause) {
      if (generation.current === attempt) setError(cause instanceof Error ? cause.message : 'Gambar tidak dapat dibaca. Coba berkas lain.');
    } finally {
      if (generation.current === attempt) setBusy(false);
    }
  }

  async function startCamera() {
    stop();
    setPreview(undefined);
    const attempt = generation.current;
    setCandidates([]);
    selectPayload('');
    setError('');
    setCamera(true);
    try {
      const active = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 } }, audio: false });
      if (generation.current !== attempt || !video.current) {
        active.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = active;
      const player = video.current;
      player.srcObject = active;
      await player.play();
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Camera unavailable');

      async function scan() {
        if (generation.current !== attempt) return;
        try {
          const scale = Math.min(1, 960 / Math.max(player.videoWidth, player.videoHeight));
          canvas.width = Math.round(player.videoWidth * scale);
          canvas.height = Math.round(player.videoHeight * scale);
          if (context && canvas.width && canvas.height) {
            context.drawImage(player, 0, 0, canvas.width, canvas.height);
            const codes = await readQr(context.getImageData(0, 0, canvas.width, canvas.height));
            if (generation.current !== attempt) return;
            if (codes.length) {
              const snapshot = canvas.toDataURL('image/jpeg', 0.8);
              canvas.toBlob(blob => onImage?.(blob), 'image/jpeg', 0.85);
              stop();
              setPreview({ url: snapshot, name: 'Hasil pindai kamera' });
              accept(codes);
              return;
            }
          }
          timer.current = window.setTimeout(scan, 300);
        } catch {
          if (generation.current === attempt) {
            stop();
            setError('Kamera tidak bisa memindai. Unggah gambar atau tempel kode.');
          }
        }
      }
      await scan();
    } catch {
      if (generation.current === attempt) {
        stop();
        setError('Kamera tidak tersedia atau izinnya ditolak. Unggah gambar atau tempel kode.');
      }
    }
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const file = Array.from(event.dataTransfer.files)[0];
    if (!file) return;
    if (!qrImageTypes.includes(file.type)) { setError('Pilih gambar JPG, PNG, atau WEBP.'); return; }
    void readImage(file);
  }

  function paste(event: ClipboardEvent<HTMLElement>) {
    const item = Array.from(event.clipboardData.files).find(file => qrImageTypes.includes(file.type));
    if (item) {
      event.preventDefault();
      void readImage(item);
    }
  }

  const valid = candidates.length === 1 && parseQris(candidates[0]).status === 'VALID';
  return (
    <div className="qr-input" onPaste={paste}>
      <input ref={fileInput} type="file" accept={qrImageTypes.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void readImage(file);
        }} />

      {camera ? (
        <div className="qr-viewfinder">
          <video ref={video} playsInline muted aria-label="Pratinjau kamera" />
          <span className="qr-corners" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="qr-scanline" aria-hidden="true" />
          <p className="qr-viewfinder-hint" role="status">Arahkan kamera ke kode QRIS</p>
          <button type="button" className="qr-viewfinder-close" onClick={stop} aria-label="Tutup kamera"><X className="size-5" /></button>
        </div>
      ) : (
        <div className={cn('qr-dropzone', dragging && 'is-dragging', preview && 'has-preview', error && 'has-error')}
          onDragEnter={event => { event.preventDefault(); dragDepth.current++; setDragging(true); }}
          onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
          onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
          onDrop={drop}>
          {preview ? (
            <div className="qr-preview">
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
              <img src={preview.url} alt="" />
              <div className="min-w-0 flex-1">
                <p className="qr-preview-name" title={preview.name}>{preview.name}</p>
                {busy && <p className="qr-state" role="status"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> Membaca kode QR…</p>}
                {!busy && valid && <p className="qr-state is-ok" role="status"><CheckCircle2 className="size-4" /> {readyLabel}</p>}
                {!busy && candidates.length === 1 && !valid && <p className="qr-state" role="status">Kode QR terbaca, tetapi bukan QRIS yang lengkap.</p>}
                {!busy && candidates.length > 1 && <p className="qr-state" role="status">{candidates.length} kode terbaca. Pilih salah satu di bawah.</p>}
              </div>
              <button type="button" className="qr-preview-action" onClick={() => fileInput.current?.click()} aria-label="Ganti gambar"><RefreshCw className="size-4" /></button>
              <button type="button" className="qr-preview-action" onClick={clear} aria-label="Hapus gambar"><X className="size-4" /></button>
            </div>
          ) : (
            <button type="button" className="qr-drop-button" onClick={() => fileInput.current?.click()}>
              <span className="qr-drop-icon" aria-hidden="true"><ImageUp className="size-6" /></span>
              <span className="qr-drop-title">{dragging ? 'Lepaskan gambar di sini' : 'Seret & lepas gambar QRIS'}</span>
              <span className="qr-drop-sub">atau <u>klik untuk memilih</u> dari perangkat</span>
              <span className="qr-drop-meta">JPG, PNG, WEBP · maks. 8 MB · bisa juga tempel gambar (Ctrl+V)</span>
            </button>
          )}
        </div>
      )}

      {!camera && (
        <>
          <div className="qr-divider" aria-hidden="true"><span>atau</span></div>
          <button type="button" className="qr-camera-button" onClick={startCamera}>
            <span className="qr-camera-icon" aria-hidden="true"><Camera className="size-5" /></span>
            <span className="min-w-0 text-left">
              <span className="block font-semibold">Pindai dengan kamera</span>
              <span className="block text-xs font-normal text-muted-foreground">Arahkan kamera ke QRIS di layar atau stiker</span>
            </span>
          </button>
        </>
      )}

      {error && <p role="alert" className="checker-error">{error}</p>}
      {candidates.length > 1 && (
        <fieldset className="checker-candidates">
          <legend>{candidatesLabel}</legend>
          {candidates.map((candidate, index) => (
            <label key={candidate}>
              <input type="radio" name={uid + "-candidate"} checked={payload === candidate} onChange={() => selectPayload(candidate)} />
              Kode {index + 1} {parseQris(candidate).status === 'VALID' ? '· QRIS terbaca' : ''}
            </label>
          ))}
        </fieldset>
      )}

      <div className="qr-paste">
        <button type="button" className="qr-paste-toggle" aria-expanded={pasteOpen} aria-controls={uid + "-payload-wrap"} onClick={() => setPasteOpen(open => !open)}>
          <ClipboardPaste className="size-4" aria-hidden="true" /> Punya teks kode QRIS? Tempel di sini
        </button>
        <div id={uid + "-payload-wrap"} hidden={!pasteOpen && !(payload && !candidates.length)}>
          <label htmlFor={uid + "-payload"} className="sr-only">Teks kode QRIS</label>
          <textarea id={uid + "-payload"} rows={2} maxLength={MAX_QRIS_BYTES} placeholder="000201010211…"
            value={candidates.length ? '' : payload}
            onChange={event => {
              stop();
              setPreview(undefined);
              setCandidates([]);
              setError('');
              selectPayload(event.target.value);
              onImage?.(null);
            }} />
        </div>
      </div>
    </div>
  );
}
