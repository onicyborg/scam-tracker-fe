'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CircleHelp, ShieldAlert } from 'lucide-react';
import type { CheckerResult } from '@/contracts/checker-v1';
import { CheckForm, checkerResultKey } from '@/components/checker/check-form';
import { Button } from '@/components/ui/button';

const descriptions = {
  INVALID_INPUT: ['Data belum bisa diperiksa', 'Periksa kembali nomor dan penyedia, atau pindai ulang kode QRIS.'],
  UNSUPPORTED_QR: ['Kode QR tidak didukung', 'Gunakan QRIS merchant atau cek rekening dan dompet digital secara langsung.'],
  INSUFFICIENT_IDENTIFIER: ['Identitas tujuan belum terbaca', 'Pindai ulang QRIS atau coba cek rekening atau dompet digital.'],
  AMBIGUOUS_MATCH: ['Tujuan transaksi belum dapat dipastikan', 'Pindai ulang QRIS atau periksa nomor dan penyedia yang kamu pilih.'],
  NO_REPORTS_FOUND: ['Belum ada laporan yang dipublikasikan', 'Belum ditemukan laporan publik yang cocok. Ini bukan jaminan transaksi aman.'],
  SERVICE_UNAVAILABLE: ['Pengecekan sedang tidak tersedia', 'Coba lagi beberapa saat. Hasil belum bisa diperiksa.'],
  RATE_LIMITED: ['Batas pengecekan tercapai', 'Tunggu sekitar satu menit sebelum mencoba lagi.'],
  REPORTED: ['Ada laporan yang dipublikasikan', 'Terdapat laporan dugaan penipuan yang telah ditinjau.'],
  CORROBORATED: ['Ada laporan yang didukung sumber lain', 'Pertimbangkan informasi yang tersedia sebelum mengambil keputusan.'],
  OFFICIAL_CONFIRMATION: ['Ada konfirmasi resmi yang tercatat', 'Baca ringkasan dan pertimbangkan detail transaksi sebelum membayar.'],
} as const;

export function CheckerResultView() {
  const [result, setResult] = useState<CheckerResult | null>();
  const readOnce = useRef(false);
  useEffect(() => {
    if (readOnce.current) return;
    readOnce.current = true;
    let data: CheckerResult | null = null;
    try {
      const stored = JSON.parse(sessionStorage.getItem(checkerResultKey) ?? 'null');
      sessionStorage.removeItem(checkerResultKey);
      if (stored && typeof stored.status === 'string' && Object.hasOwn(descriptions, stored.status)) data = stored;
    } catch {
      // A fresh check is available without persisted results.
    }
    queueMicrotask(() => setResult(data));
  }, []);

  if (result === undefined) return <p role="status">Memuat hasil…</p>;
  if (!result) return <CheckForm onResult={setResult} />;

  const [title, description] = descriptions[result.status];
  const needsAlternate = result.status === 'AMBIGUOUS_MATCH' || result.status === 'INSUFFICIENT_IDENTIFIER';
  return (
    <>
      <div className="account-icon">{'display' in result ? <ShieldAlert aria-hidden="true" /> : <CircleHelp aria-hidden="true" />}</div>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      {'display' in result && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="break-all font-mono text-3xl sm:text-[40px]">{result.display.maskedIdentifier}</p>
          <p>{result.summary}</p>
          <p className="text-sm text-muted-foreground">
            {result.approvedReportCount} laporan dipublikasikan. Ditinjau {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(result.reviewedAt))}.
          </p>
          {result.hasActiveDispute && <p className="rounded-md bg-warning-surface p-2 text-sm text-warning">Ada sanggahan yang sedang ditinjau.</p>}
          {result.publications?.map((id, index) => <div key={id} className="flex flex-wrap gap-3 text-sm font-medium text-primary">
            <Link href={'/publikasi/' + id} className="underline">Bukti publikasi {index + 1}</Link>
            <Link href={'/sanggah?publikasi=' + id} className="underline">Ajukan sanggahan</Link>
          </div>)}
        </div>
      )}
      {needsAlternate ? (
        <div className="flex flex-wrap gap-2">
          <Button asChild className="min-h-11"><Link href="/?jenis=qris#pratinjau">Pindai ulang QRIS</Link></Button>
          <Button asChild variant="outline" className="min-h-11"><Link href="/#pratinjau">Cek rekening</Link></Button>
          <Button asChild variant="outline" className="min-h-11"><Link href="/?jenis=wallet#pratinjau">Cek dompet digital</Link></Button>
        </div>
      ) : <Button asChild className="min-h-11"><Link href="/#pratinjau">Cek lagi</Link></Button>}
    </>
  );
}
