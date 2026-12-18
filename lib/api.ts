'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly body: Record<string, unknown> = {}) {
    super(code);
  }
  get fieldErrors() { return (this.body.fieldErrors ?? {}) as Record<string, string>; }
}

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Masuk dulu untuk melanjutkan.',
  EMAIL_VERIFICATION_REQUIRED: 'Verifikasi email dulu untuk melanjutkan.',
  FULL_VERIFICATION_REQUIRED: 'Lengkapi verifikasi WhatsApp dan data diri dulu.',
  ACCOUNT_SUSPENDED: 'Akunmu sedang dibatasi sehingga belum bisa berkontribusi.',
  STAFF_ONLY: 'Halaman ini khusus moderator dengan MFA aktif.',
  RATE_LIMITED: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
  RATE_LIMIT_UNAVAILABLE: 'Layanan sedang sibuk. Coba lagi sebentar lagi.',
  REPORT_NOT_FOUND: 'Laporan tidak ditemukan atau sudah ditarik.',
  REPORT_HIDDEN: 'Laporan ini disembunyikan moderator.',
  INTEL_DUPLICATE: 'Informasi yang sama sudah ada di canvas ini.',
  INTEL_HAS_CHILDREN: 'Informasi ini masih punya turunan.',
  INTEL_LIMIT: 'Canvas sudah mencapai batas 300 informasi.',
  INTEL_ALREADY_DECIDED: 'Usulan ini sudah diputuskan.',
  DECISION_FORBIDDEN: 'Hanya pelapor atau moderator yang bisa memutuskan usulan.',
  UPLOAD_TYPE_UNSUPPORTED: 'Jenis berkas ini belum didukung. Bukti: JPG, PNG, WEBP, atau PDF. Diskusi juga menerima video dan dokumen Office.',
  PAYLOAD_TOO_LARGE: 'Berkas terlalu besar. Maksimal 8 MB, atau 20 MB untuk video.',
  INVALID_INPUT: 'Periksa kembali data yang kamu masukkan.',
  INVALID_REQUEST: 'Periksa kembali isian yang ditandai.',
  FORBIDDEN_ORIGIN: 'Permintaan ditolak. Muat ulang halaman lalu coba lagi.',
  SERVICE_UNAVAILABLE: 'Layanan sedang tidak tersedia. Coba lagi nanti.',
  OTP_COOLDOWN: 'Tunggu satu menit sebelum meminta kode baru.',
  OTP_DELIVERY_UNCERTAIN: 'Status pengiriman belum pasti. Tunggu satu menit sebelum meminta kode baru.',
  OTP_DELIVERY_FAILED: 'Kode belum bisa dikirim. Coba lagi setelah satu menit.',
  INVALID_OTP: 'Kode salah, sudah dipakai, atau kedaluwarsa.',
  PHONE_UNAVAILABLE: 'Nomor ini sudah dipakai akun lain.',
  INVALID_PHONE: 'Masukkan nomor WhatsApp Indonesia yang valid.',
  REAUTH_REQUIRED: 'Kata sandi atau kode autentikator tidak cocok.',
  EMAIL_UNAVAILABLE: 'Alamat email ini belum bisa digunakan.',
  FLAG_ALREADY_RESOLVED: 'Laporan konten ini sudah ditangani.',
  OWN_ROLE_LOCKED: 'Peranmu sendiri hanya bisa diubah oleh Super Admin lain.',
  USER_NOT_FOUND: 'Akun tidak ditemukan atau emailnya belum terverifikasi.',
  CANNOT_SUSPEND_SELF: 'Kamu tidak bisa membatasi akunmu sendiri.',
  INVALID_QRIS: 'Kode QRIS tidak terbaca.',
  QRIS_NMID_MISSING: 'QRIS ini tidak memuat NMID sehingga belum bisa dicek.',
};

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    const custom = typeof error.body.message === 'string' ? error.body.message : undefined;
    return custom ?? messages[error.code] ?? 'Permintaan belum berhasil. Coba lagi.';
  }
  return 'Koneksi terputus. Periksa jaringan lalu coba lagi.';
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {}) {
  const headers: Record<string, string> = { ...init.headers };
  let body: BodyInit | undefined;
  if (init.body instanceof Blob) body = init.body;
  else if (init.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(init.body); }
  const response = await fetch('/api/v1' + path, { method: init.method ?? (body ? 'POST' : 'GET'), headers, body, cache: 'no-store', signal: init.signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.code ?? 'HTTP_' + response.status, data);
  return data as T;
}

/** Minimal data hook: loads on mount and whenever `path` changes; `reload` refetches silently. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(!!path);
  const current = useRef(path);
  const load = useCallback(async (quiet = false) => {
    if (!path) return;
    current.current = path;
    if (!quiet) setLoading(true);
    try {
      const value = await api<T>(path);
      if (current.current === path) { setData(value); setError(undefined); }
    } catch (cause) {
      if (current.current === path) setError(cause);
    } finally {
      if (current.current === path) setLoading(false);
    }
  }, [path]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; state is set after the request resolves.
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, reload: () => load(true), setData };
}

export async function uploadFile(file: File, purpose: 'EVIDENCE' | 'CHAT' | 'INTEL' | 'SOURCE') {
  const created = await api<{ id: string; name: string; status: string }>('/uploads?purpose=' + purpose, {
    method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) },
  });
  return waitForScan(created.id);
}

/** Polls the security scan of an upload for about 90 seconds; still PENDING afterwards means the worker is slow or down. */
export async function waitForScan(id: string) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const status = await api<{ id: string; status: 'PENDING' | 'CLEAN' | 'REJECTED'; note: string | null }>('/uploads/' + id);
    if (status.status !== 'PENDING') return status;
    await new Promise(resolve => setTimeout(resolve, attempt < 5 ? 700 : 1500));
  }
  return { id, status: 'PENDING' as const, note: 'Pemeriksaan keamanan lebih lama dari biasanya.' };
}

export const uploadAccept = 'image/jpeg,image/png,image/webp,application/pdf';
/** Chat also takes video and Office documents (the backend refuses them for evidence). */
export const chatAccept = uploadAccept + ',video/mp4,video/webm,video/quicktime,'
  + 'application/vnd.openxmlformats-officedocument.wordprocessingml.document,'
  + 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation';
export const fileUrl = (id: string, options: { thumb?: boolean; download?: boolean } = {}) =>
  '/api/v1/files/' + id + (options.thumb ? '?thumb=1' : options.download ? '?download=1' : '');
