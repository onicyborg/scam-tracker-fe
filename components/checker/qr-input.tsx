'use client';

import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { MAX_QRIS_BYTES, parseQris } from '@/contracts/qris-v1';
import { Button } from '@/components/ui/button';
import { readQr } from './read-qr';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageBytes = 8 * 1024 * 1024;
const maxImagePixels = 16_000_000;

export function QrInput({ payload, selectPayload }: { payload: string; selectPayload: (value: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const generation = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number>(undefined);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  async function readImage(image: Blob) {
    stop();
    const attempt = generation.current;
    setCandidates([]);
    selectPayload('');
    setError('');
    if (!imageTypes.includes(image.type) || image.size > maxImageBytes) {
      setError('Pilih gambar JPG, PNG, atau WEBP dengan ukuran maksimal 8 MB.');
      return;
    }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(image);
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > maxImagePixels) throw new Error('IMAGE_TOO_LARGE');
      const codes = await readQr(image);
      if (generation.current !== attempt) return;
      accept(codes);
      if (!codes.length) setError('Kode QR tidak terbaca. Coba foto yang lebih jelas.');
    } catch (cause) {
      if (generation.current === attempt) setError(cause instanceof Error && cause.message === 'IMAGE_TOO_LARGE'
        ? 'Resolusi gambar terlalu besar. Pilih gambar yang lebih kecil.'
        : 'Gambar tidak dapat dibaca. Coba berkas lain.');
    } finally {
      if (generation.current === attempt) setBusy(false);
    }
  }

  async function startCamera() {
    stop();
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
              stop();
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

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const item = Array.from(event.clipboardData.files).find(file => imageTypes.includes(file.type));
    if (item) {
      event.preventDefault();
      void readImage(item);
    }
  }

  return (
    <div className="checker-fields">
      <div className="checker-qr-actions">
        <Button type="button" variant="outline" onClick={camera ? stop : startCamera}>{camera ? 'Tutup kamera' : 'Pindai dengan kamera'}</Button>
        <label className="checker-file">
          Unggah gambar
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Unggah gambar QRIS" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void readImage(file);
          }} />
        </label>
      </div>
      <video ref={video} playsInline muted hidden={!camera} className="checker-camera" aria-label="Pratinjau kamera" />
      {busy && <p role="status">Membaca gambar…</p>}
      {error && <p role="alert" className="checker-error">{error}</p>}
      {candidates.length > 1 && (
        <fieldset className="checker-candidates">
          <legend>Pilih kode yang ingin diperiksa</legend>
          {candidates.map((candidate, index) => (
            <label key={candidate}>
              <input type="radio" name="qr-candidate" checked={payload === candidate} onChange={() => selectPayload(candidate)} />
              Kode {index + 1} {parseQris(candidate).status === 'VALID' ? '· QRIS terbaca' : ''}
            </label>
          ))}
        </fieldset>
      )}
      {candidates.length === 1 && <p role="status">Satu kode terbaca dan siap diperiksa.</p>}
      <label htmlFor="checker-qr-payload">Tempel kode atau gambar QRIS</label>
      <textarea id="checker-qr-payload" rows={2} maxLength={MAX_QRIS_BYTES} onPaste={paste}
        value={candidates.length ? '' : payload}
        onChange={event => {
          stop();
          setCandidates([]);
          setError('');
          selectPayload(event.target.value);
        }} />
    </div>
  );
}
