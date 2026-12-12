import type { CaseEdge, CaseEvent, CaseNode, CaseRole } from '@/contracts/cases-v1';
import { ReportRequestError, reportError, reportRequest, writeReport } from '@/components/reports/api';

type WithAcl<T> = T & { restrictedSources: number };
export type Snapshot = {
  version: number; currentVersion: number; nodes: (WithAcl<CaseNode> & { isRoot?: boolean })[]; edges: WithAcl<CaseEdge>[]; events: WithAcl<CaseEvent>[];
};
export type Member = { id: string; alias: string; role: CaseRole; accepted: boolean; isCreator: boolean };
export type CaseDetail = { published?: boolean; requests?: {id: string; alias: string}[]; threadId?: string | null; id: string; title: string; description: string; role: CaseRole; version: number; members: Member[] };
export type CaseSummary = Pick<CaseDetail, 'id' | 'title' | 'role' | 'version'> & { updatedAt: string; accepted: boolean };
export type HistoryItem = { version: number; action: string; createdAt: string; alias: string | null };
export type Page<T, Cursor = string> = { items: T[]; nextCursor: Cursor | null };
export const roleLabels: Record<CaseRole, string> = { owner: 'Pemilik', moderator: 'Moderator kasus', editor: 'Anggota', viewer: 'Pembaca' };
export const nodeLabels = { BANK: 'Rekening bank', WALLET: 'Dompet digital', QRIS: 'QRIS', WEBSITE: 'Situs web',
  SOCIAL: 'Akun sosial', EVIDENCE: 'Bukti', EVENT: 'Kejadian', LOCATION: 'Lokasi', PHONE: 'Nomor telepon', PERSON: 'Pihak yang disebut', OTHER: 'Catatan lain' };
export const relationLabels = { PAYMENT: 'Pembayaran', COMMUNICATION: 'Komunikasi', REFERENCES: 'Rujukan',
  SAME_LOCATION: 'Lokasi yang sama', OTHER: 'Lainnya' };

export function runCase<T>(path = '', method?: string, data?: object, notify = true) {
  return reportRequest<T>('/cases' + path, method ? data ? writeReport(method, data) : { method } : undefined, notify);
}

export function accessLost(error: unknown) {
  return error instanceof ReportRequestError && (error.status === 401 || error.data.code === 'CASE_NOT_FOUND');
}

export function caseError(error: unknown) {
  const code = error instanceof ReportRequestError ? error.data.code : '';
  return ({
    AUTH_REQUIRED: 'Masuk untuk membuka kasus.',
    L2_REQUIRED: 'Verifikasi email dan nomor WhatsApp sebelum membuat kasus.',
    CASE_NOT_FOUND: 'Kasus tidak tersedia atau aksesmu sudah dicabut.',
    CASE_VERSION_NOT_FOUND: 'Versi kasus tidak tersedia.',
    CASE_READ_ONLY: 'Peranmu tidak mengizinkan perubahan ini.',
    CASE_SOURCE_NOT_FOUND: 'Sumber tidak tersedia atau kamu tidak memiliki izin untuk membukanya.',
    CASE_SOURCE_LIMIT: 'Tiap item dapat memiliki maksimal delapan sumber.',
    CASE_CONTENT_LIMIT: 'Jumlah item pada kasus sudah mencapai batas.',
    CASE_ATTACHMENT_INVALID: 'Pilih JPG, PNG, WEBP, atau PDF yang valid, maksimal 8 MiB.',
    CASE_ATTACHMENT_UNAVAILABLE: 'Penyimpanan lampiran belum tersedia.',
    CASE_ATTACHMENT_SCAN_UNAVAILABLE: 'Pemindaian PDF sedang tidak tersedia. Coba lagi nanti.',
    CASE_QRIS_INVALID: 'Gambar harus memuat satu kode QRIS yang valid dan bisa dibaca.',
    CASE_ROOT_NODE_LOCKED: 'Isi node pusat mengikuti laporan awal dan dikunci.',
    CASE_ITEM_NOT_FOUND: 'Item sudah tidak ada dalam versi terkini.',
    CASE_EDGE_INVALID: 'Pilih dua node yang berbeda.',
    CASE_INVITEE_NOT_FOUND: 'Alias terverifikasi tidak ditemukan atau undangan sudah dicabut.',
    CASE_MEMBER_PROTECTED: 'Peran anggota ini tidak dapat kamu ubah.',
    CASE_MEMBER_LIMIT: 'Kasus sudah mencapai batas anggota.',
    INVALID_REQUEST: 'Periksa isian sebelum menyimpan, termasuk sumber dan tanggal kejadian.',
    VERSION_CONFLICT: 'Kasus telah berubah. Tinjau versi terbaru sebelum menyimpan ulang.',
  } as Record<string, string>)[code ?? ''] ?? reportError(error);
}

export function displayDay(date: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
}
