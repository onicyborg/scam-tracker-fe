import { sileo } from 'sileo';

export const reportLabels = {
  DRAFT: 'Draft privat',
  PENDING_REVIEW: 'Menunggu tinjauan',
  NEEDS_EVIDENCE: 'Perlu bukti tambahan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  RETRACTED: 'Ditarik',
} as const;

export class ReportRequestError extends Error {
  constructor(public status: number, public data: { code?: string; fieldErrors?: Record<string, string>; resetAt?: string }) { super(data.code); }
}

export async function reportRequest<T>(path: string, options: RequestInit = {}, notify = true) {
  const response = await fetch('/api/v1' + path, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ReportRequestError(response.status, data ?? {});
  const method = options.method?.toUpperCase();
  const intermediate = /\/(?:intent|content|original|download)$/.test(path)
    || (method === 'POST' && path.endsWith('/evidence'))
    || (method === 'PUT' && path.includes('/evidence/'));
  if (notify && method && method !== 'GET' && !intermediate) {
    sileo.success({ title: method === 'DELETE' ? 'Item dihapus' : 'Perubahan tersimpan' });
  }
  return data as T;
}

export function writeReport(method: string, body: object, key?: string): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) }, body: JSON.stringify(body) };
}

export function reportError(error: unknown) {
  if (!(error instanceof ReportRequestError)) return 'Permintaan belum berhasil. Coba lagi.';
  if (error.data.resetAt) return 'Kuota habis. Coba lagi pada ' + new Intl.DateTimeFormat('id-ID',
    { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(error.data.resetAt)) + ' WIB.';
  return ({
    AUTH_REQUIRED: 'Masuk untuk membuka laporanmu.',
    L2_REQUIRED: 'Verifikasi email dan nomor WhatsApp sebelum membuat atau mengirim laporan.',
    VERSION_CONFLICT: 'Laporan sudah berubah. Muat ulang sebelum melanjutkan.',
    EMPTY_DRAFT: 'Isi minimal satu bagian untuk menyimpan draft.',
    REPORT_NOT_FOUND: 'Laporan tidak ditemukan.',
    REPORT_INCOMPLETE: 'Lengkapi bagian yang ditandai sebelum mengirim laporan.',
    AGREEMENT_REQUIRED: 'Setujui pernyataan sebelum mengirim laporan.',
    REPORT_LOCKED: 'Status laporan saat ini tidak mengizinkan tindakan ini.',
    CONTRIBUTION_SUSPENDED: 'Pengiriman laporan untuk akunmu sedang dibatasi.',
    EVIDENCE_SIZE_INVALID: 'Ukuran berkas melebihi batas.',
    EVIDENCE_LIMIT: 'Satu laporan dapat memiliki maksimal 10 bukti aktif.',
    EVIDENCE_MISMATCH: 'Ukuran atau format berkas berbeda dari yang dipilih.',
    EVIDENCE_NOT_READY: 'Unggahan belum selesai atau sudah kedaluwarsa.',
    EVIDENCE_EXPIRED: 'Waktu unggah berakhir. Pilih berkas lagi.',
    CHALLENGE_REQUIRED: 'Selesaikan pemeriksaan keamanan sebelum mengirim laporan.',
    RATE_LIMITED: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.',
  } as Record<string, string>)[error.data.code ?? ''] ?? 'Permintaan belum berhasil. Coba lagi.';
}
