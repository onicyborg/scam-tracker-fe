'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight, CircleHelp, MessagesSquare, Search, SearchCheck } from 'lucide-react';
import { BankIcon, PhoneIcon, QrisIcon, WalletIcon } from '@/components/motion/animated-icons';
import { QrInput } from '@/components/checker/qr-input';
import { Button } from '@/components/ui/button';
import { api, errorMessage, ApiError } from '@/lib/api';
import { relative } from '@/lib/format';
import type { CheckResult, Reference } from '@/lib/types';
import { cn } from '@/lib/utils';
import '@/components/checker/checker.css';
import { SlideIndicator } from '@/components/motion/slide-indicator';
import { PublicSources } from '@/components/checker/public-sources';

export const checkTypes = [
  { type: 'BANK', label: 'Rekening bank', short: 'Bank', icon: BankIcon },
  { type: 'WALLET', label: 'E-wallet', short: 'E-wallet', icon: WalletIcon },
  { type: 'QRIS', label: 'QRIS', short: 'QRIS', icon: QrisIcon },
  { type: 'PHONE', label: 'Nomor HP / WA', short: 'Nomor HP', icon: PhoneIcon },
] as const;
export type CheckType = typeof checkTypes[number]['type'];

const qrisErrors: Record<string, string> = {
  UNSUPPORTED_QR: 'Kode ini bukan QRIS pembayaran yang didukung.',
  INSUFFICIENT_IDENTIFIER: 'QRIS ini tidak memuat NMID sehingga belum bisa dicek.',
  AMBIGUOUS_MATCH: 'QRIS ini memuat beberapa identitas merchant. Coba kode lain.',
  INVALID_INPUT: 'Data belum sesuai. Periksa lagi nomor atau kode yang kamu masukkan.',
};

let referenceCache: Promise<Reference> | undefined;
export function loadReference() {
  referenceCache ??= api<Reference>('/reference').catch(error => { referenceCache = undefined; throw error; });
  return referenceCache;
}

export function Checker({ initialType = 'BANK', compact = false, onChecked }: { initialType?: CheckType; compact?: boolean; onChecked?(result: CheckResult): void }) {
  const [type, setType] = useState<CheckType>(initialType);
  const [reference, setReference] = useState<Reference>();
  const [provider, setProvider] = useState('');
  const [value, setValue] = useState('');
  const [payload, setPayload] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CheckResult>();
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => { void loadReference().then(setReference).catch(() => setError('Daftar bank belum termuat. Muat ulang halaman.')); }, []);

  function choose(next: CheckType) { setType(next); setProvider(''); setValue(''); setPayload(''); setError(''); setResult(undefined); }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (type === 'QRIS' && !payload.trim()) { setError('Pindai, unggah, atau tempel kode QRIS dulu.'); return; }
    setPending(true); setError(''); setResult(undefined);
    try {
      const body = type === 'QRIS' ? { type, payload: payload.trim() } : type === 'PHONE' ? { type, value } : { type, provider, value };
      const next = await api<CheckResult>('/checks', { body });
      setResult(next);
      onChecked?.(next);
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (cause) {
      setError(cause instanceof ApiError && qrisErrors[cause.code] ? qrisErrors[cause.code] : errorMessage(cause));
    } finally { setPending(false); }
  }

  const providers = type === 'BANK' ? reference?.banks : type === 'WALLET' ? reference?.wallets : undefined;
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-4" aria-label="Cek tujuan transaksi">
        <div role="tablist" aria-label="Jenis tujuan" className="relative grid grid-cols-4 gap-1 rounded-xl border bg-muted p-1">
          <SlideIndicator className="rounded-lg bg-card shadow-[0_2px_12px_rgb(0_0_0/.35)]" />
          {checkTypes.map(({ type: option, short, label, icon: Icon }) => (
            <button key={option} type="button" role="tab" aria-selected={type === option} aria-label={label} onClick={() => choose(option)}
              className={cn('relative flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[0.72rem] font-semibold sm:flex-row sm:gap-1.5 sm:text-sm',
                type === option ? 'bg-card text-foreground shadow-[0_2px_12px_rgb(0_0_0/.35)]' : 'text-muted-foreground hover:text-foreground')}>
              <Icon className={cn('size-4', type === option && 'text-primary')} aria-hidden="true" />{short}
            </button>
          ))}
        </div>
        <fieldset disabled={pending} className="checker-fields">
          <legend className="sr-only">Data yang dicek</legend>
          {type === 'QRIS' ? <QrInput payload={payload} selectPayload={setPayload} /> : (
            <div className={cn('grid gap-3', providers && !compact && 'sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]')}>
              {providers && <div className="checker-fields">
                <label htmlFor="check-provider">{type === 'BANK' ? 'Bank' : 'E-wallet'}</label>
                <select id="check-provider" required value={provider} onChange={event => setProvider(event.target.value)}>
                  <option value="">Pilih {type === 'BANK' ? 'bank' : 'e-wallet'}</option>
                  {providers.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
                </select>
              </div>}
              {(type === 'PHONE' || providers || !reference) && <div className="checker-fields">
                <label htmlFor="check-value">{type === 'BANK' ? 'Nomor rekening' : type === 'WALLET' ? 'Nomor e-wallet' : 'Nomor HP atau WhatsApp'}</label>
                <input id="check-value" required autoComplete="off" inputMode={type === 'BANK' ? 'numeric' : 'tel'} maxLength={32}
                  placeholder={type === 'BANK' ? 'contoh: 0123456789' : '08xx xxxx xxxx'} value={value} onChange={event => setValue(event.target.value)} />
              </div>}
            </div>
          )}
        </fieldset>
        {error && <p role="alert" className="checker-error">{error}</p>}
        <Button type="submit" disabled={pending} className="h-12 w-full text-base font-semibold">
          <Search className="size-[18px]" /> {pending ? 'Memeriksa…' : 'Cek sekarang'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Gratis, tanpa login. Kami tidak menyimpan nomor yang kamu cek.</p>
      </form>
      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {pending && <div className="space-y-2"><div className="h-20 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" /></div>}
        {result && <CheckOutcome result={result} compact={compact} />}
      </div>
    </div>
  );
}

export function CheckOutcome({ result, compact }: { result: CheckResult; compact?: boolean }) {
  const found = result.status !== 'NO_REPORTS_FOUND';
  const tone = result.status === 'REPORTED' ? 'danger' : result.status === 'MENTIONED' ? 'warning' : 'neutral';
  const Icon = result.status === 'REPORTED' ? AlertTriangle : result.status === 'MENTIONED' ? CircleHelp : SearchCheck;
  const shown = compact ? result.matches.slice(0, 2) : result.matches;
  return (
    <div className="space-y-3">
    <section className={cn('st-fade-in overflow-hidden rounded-xl border',
      tone === 'danger' ? 'border-destructive/50 bg-danger-surface' : tone === 'warning' ? 'border-warning/50 bg-warning-surface' : 'bg-card')}>
      <div className="flex gap-3 p-4">
        <Icon className={cn('mt-0.5 size-6 shrink-0', tone === 'danger' ? 'text-destructive' : tone === 'warning' ? 'text-warning' : 'text-primary')} aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">{result.display.providerLabel ? result.display.providerLabel + ' · ' : ''}{result.display.masked}</p>
          <h3 className="mt-0.5 text-base font-semibold leading-snug">
            {result.status === 'REPORTED' ? `Ditemukan di ${result.reportCount} laporan publik`
              : result.status === 'MENTIONED' ? `Disebut sebagai usulan di ${result.reportCount} laporan`
                : 'Belum ada laporan yang dipublikasikan'}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {result.status === 'REPORTED' ? 'Baca kronologi dan bukti sebelum mengirim uang. Kalau ragu, tunda transaksi.'
              : result.status === 'MENTIONED' ? 'Pengguna lain mengusulkan data ini, tapi belum disetujui pelapor. Tetap berhati-hati.'
                : 'Ini bukan jaminan aman. Pastikan identitas penerima dan jangan terburu-buru transfer.'}
          </p>
        </div>
      </div>
      {found && <ul className="divide-y border-t bg-background/40">
        {shown.map(({ report, match }) => (
          <li key={report.code} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">{report.code}</span><span>·</span><span>{report.categoryLabel}</span><span>·</span><span>{relative(report.createdAt)}</span>
                {match.status === 'PROPOSED' && <span className="st-chip" data-tone="warning">Usulan</span>}
              </p>
              <Link href={'/laporan/' + report.code} className="mt-1 block font-semibold hover:text-primary hover:underline">{report.title}</Link>
              <p className="mt-0.5 text-xs text-muted-foreground">{match.relation ?? 'Terkait laporan'} · {report.counts.messages} pesan diskusi</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button asChild size="sm" variant="outline"><Link href={'/laporan/' + report.code + '?tab=diskusi'}><MessagesSquare className="size-4" /> Diskusi</Link></Button>
              <Button asChild size="sm"><Link href={'/laporan/' + report.code}>Lihat laporan <ArrowRight className="size-4" /></Link></Button>
            </div>
          </li>
        ))}
        {compact && result.matches.length > shown.length && <li className="p-3 text-center text-sm"><Link className="text-primary underline" href="/cek">Lihat semua di halaman Cek</Link></li>}
      </ul>}
      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">{result.disclaimer}</p>
    </section>
    <PublicSources items={result.publicSources ?? []} />
    </div>
  );
}
