'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { ReportRequestError, reportRequest } from '@/components/reports/api';

export function operationError(error: unknown) {
  if (!(error instanceof ReportRequestError)) return 'Permintaan belum berhasil. Coba lagi.';
  switch (error.data.code) {
    case 'AUTH_REQUIRED': return 'Masuk untuk melanjutkan.';
    case 'MODERATOR_REQUIRED':
    case 'ADMIN_REQUIRED': return 'Akun ini belum memiliki izin untuk halaman ini.';
    case 'MFA_REQUIRED': return 'Aktifkan autentikasi dua faktor untuk membuka halaman staf.';
    case 'VERIFICATION_REQUIRED': return 'Verifikasi email dan selesaikan pemulihan keamanan akun jika diperlukan.';
    case 'VERSION_CONFLICT': return 'Data sudah berubah. Muat ulang sebelum mengambil keputusan.';
    case 'CHECKLIST_REQUIRED':
    case 'CHECKLIST_EVIDENCE_INVALID': return 'Lengkapi checklist dengan bukti bersih dari versi laporan ini.';
    case 'CHECKLIST_TARGET_MISSING': return 'Tujuan pembayaran belum tercatat pada laporan ini. Minta reporter melengkapinya sebelum publikasi.';
    case 'CHECKLIST_REDACTION_INVALID': return 'Pilih satu salinan redaksi yang siap untuk setiap bukti gambar yang dipakai.';
    case 'CHALLENGE_EXPIRED': return 'Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru.';
    case 'PDF_SUMMARY_ONLY': return 'Untuk PDF, gunakan ringkasan publik yang sudah disiapkan.';
    case 'RATE_LIMITED': return 'Terlalu banyak permintaan. Coba lagi sebentar lagi.';
    default: return 'Permintaan belum berhasil. Periksa isian atau coba lagi.';
  }
}

export function useOperation<T>(path: string) {
  const [state, setState] = useState<{ data?: T; error?: string; path: string }>();
  const read = useCallback((signal?: AbortSignal) => reportRequest<T>(path, { signal }).then(data => {
    if (!signal?.aborted) setState({ data, path });
  }).catch(error => { if (!signal?.aborted) setState({ error: operationError(error), path }); }), [path]);
  useEffect(() => {
    const controller = new AbortController();
    void read(controller.signal);
    return () => controller.abort();
  }, [read]);
  return { data: state?.path === path ? state.data : undefined, error: state?.path === path ? state.error : undefined, refresh: read };
}

export function OperationState({ loading, error }: { loading?: boolean; error?: string }) {
  return error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
    : loading ? <div role="status"><span className="sr-only">Memuat…</span><Skeleton className="h-24 w-full" /></div> : null;
}

export function OperationField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <Field className="min-w-0 gap-1.5"><FieldLabel htmlFor={id}>{label}</FieldLabel>{children}</Field>;
}

export const displayDate = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short',
  timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB';
