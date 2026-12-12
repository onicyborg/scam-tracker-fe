'use client';

import { useEffect, useState } from 'react';
import { ReportRequestError, reportRequest, writeReport } from '@/components/reports/api';
import { caseError } from '@/components/cases/api';

export const phaseRequest = reportRequest;
export const phaseWrite = <T,>(path: string, method: string, value: object) => reportRequest<T>(path, writeReport(method, value));

export function phaseError(error: unknown) {
  if (!(error instanceof ReportRequestError)) return 'Layanan belum bisa diakses. Coba lagi.';
  const messages: Record<string, string> = {
    AUTH_REQUIRED: 'Masuk dengan akun terverifikasi untuk melanjutkan.',
    VERIFICATION_REQUIRED: 'Selesaikan verifikasi akun untuk membuka halaman ini.',
    MFA_REQUIRED: 'Aktifkan autentikasi dua faktor untuk menggunakan fitur ini.',
    MODERATOR_REQUIRED: 'Fitur ini memerlukan peran moderator.',
    INVALID_REQUEST: 'Periksa kembali isian formulir.',
    FORUM_PHOTO_INVALID: 'Gunakan gambar JPEG, PNG, atau WebP yang bisa dibuka.',
    FORUM_NOT_FOUND: 'Diskusi tidak tersedia atau aksesmu telah dicabut.',
    FORUM_MARKUP_REJECTED: 'Gunakan teks biasa. Kode HTML dan tautan skrip ditolak.',
    FORUM_TITLE_REQUIRED: 'Isi judul diskusi.',
    FORUM_PRIVATE_DATA_REJECTED: 'Hapus alamat atau data identitas pribadi sebelum mengirim.',
    FORUM_INVALID_QUOTE: 'Kutipan tidak tersedia pada diskusi ini.',
    FORUM_THREAD_PENDING: 'Komentar tersedia setelah thread disetujui.',
    FORUM_OWN_REVIEW: 'Moderator tidak dapat meninjau kirimannya sendiri.',
    FORUM_ALREADY_REVIEWED: 'Versi ini sudah ditinjau. Muat ulang antrean.',
    FORUM_NO_PUBLIC_VERSION: 'Kiriman belum memiliki versi yang pernah ditampilkan.',
    VERSION_CONFLICT: 'Versi sudah berubah. Muat ulang sebelum mencoba kembali.',
    MAP_INVALID_DISTRICT: 'Pilih kabupaten atau kota dari katalog.',
    MAP_REPORT_UNAVAILABLE: 'Periksa ID laporan. Hanya laporan yang pernah disetujui bisa ditautkan.',
    EXPORT_UNAVAILABLE: 'Layanan ekspor belum aktif.',
    EXPORT_NOT_FOUND: 'Ekspor tidak tersedia untuk akunmu.',
    EXPORT_NOT_READY: 'Ekspor belum siap.',
    EXPORT_EXPIRED: 'Ekspor telah kedaluwarsa. Buat permintaan baru.',
    EXPORT_ORIGINAL_PERMISSION: 'Izin ekspor bukti asli belum diberikan atau sudah dicabut.',
    EXPORT_EVIDENCE_UNAVAILABLE: 'Akses ke salah satu bukti sudah berubah. Buat ekspor baru dengan sumber yang tersedia.',
    EXPORT_EVIDENCE_SCOPE: 'Pilih bukti dari versi snapshot ini.',
    EXPORT_SIZE_LIMIT: 'Jumlah ukuran bukti asli melebihi batas ekspor.',
    EXPORT_REQUEST_CONFLICT: 'Permintaan sebelumnya memakai pilihan berbeda. Coba lagi.',
    CASE_NOT_FOUND: 'Akses kasus tidak tersedia.',
  };
  return messages[error.data.code ?? ''] ?? caseError(error);
}

export function usePhaseData<T>(path: string | null, interval?: number) {
  const [state, setState] = useState<{ path: string | null; value?: T; error?: string }>({ path: null });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    let pending = false;
    const request = async () => {
      if (pending) return;
      pending = true;
      try {
        const value = await phaseRequest<T>(path);
        if (live) setState({ path, value });
      } catch (error) {
        if (live) setState({ path, error: phaseError(error) });
      } finally { pending = false; }
    };
    void request();
    const timer = interval ? window.setInterval(() => { if (document.visibilityState === 'visible') void request(); }, interval) : undefined;
    return () => { live = false; window.clearInterval(timer); };
  }, [path, retry, interval]);
  return { ...(state.path === path ? state : {}), reload: () => setRetry(value => value + 1) };
}

export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (!error && !message) return null;
  return <p className={error ? 'rounded-md border border-destructive/30 bg-card p-3 text-sm text-destructive'
    : 'rounded-md border bg-secondary/40 p-3 text-sm font-medium'} role={error ? 'alert' : 'status'}>{error || message}</p>;
}

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <header className="border-b pb-4">
    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
    <p className="mt-2 max-w-[65ch] text-sm text-muted-foreground">{description}</p>
  </header>;
}
