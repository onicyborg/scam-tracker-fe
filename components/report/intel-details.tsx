'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Download, ExternalLink, FileText, Globe, Lock, LockOpen, Play, ShieldAlert, ZoomIn } from 'lucide-react';
import { isMedia } from '@/components/ui/lightbox';
import { api, fileUrl } from '@/lib/api';
import { fileSize, formatDate, rupiah } from '@/lib/format';
import type { IntelItem, SitePreview } from '@/lib/types';
import { PointMap } from './point-map';

const profileUrl: Record<string, (handle: string) => string> = {
  instagram: h => 'https://www.instagram.com/' + h,
  facebook: h => 'https://www.facebook.com/' + h,
  tiktok: h => 'https://www.tiktok.com/@' + h,
  telegram: h => 'https://t.me/' + h,
  x: h => 'https://x.com/' + h,
};
const maskedKinds = new Set(['BANK', 'WALLET', 'QRIS', 'PHONE']);
const external = { target: '_blank', rel: 'noopener noreferrer nofollow' } as const;

/** What each kind of information can show beyond its label: a map, the QRIS image, the recipient, a site preview, a profile link, a file. */
export function KindDetails({ item, signedIn, onView }: { item: IntelItem; signedIn: boolean; onView(): void }) {
  const locked = maskedKinds.has(item.kind) && !item.attachment && item.label.includes('•');
  return <div className="space-y-3">
    {item.kind === 'LOCATION' && (item.point ? <PointMap point={item.point} />
      : <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">Hanya kota/kabupaten. Belum ada titik perkiraan di peta.</p>)}

    {(item.kind === 'BANK' || item.kind === 'WALLET') && <dl className="divide-y rounded-lg border text-sm">
      <Row label={item.kind === 'BANK' ? 'Bank' : 'E-wallet'}>{item.providerLabel ?? '-'}</Row>
      <Row label="Nomor"><span className="font-mono">{item.label}</span></Row>
      <Row label="Nama penerima">{item.details?.ownerName ? <><span className="font-medium">{item.details.ownerName}</span>
        <span className="block text-xs text-muted-foreground">Menurut penulis informasi ini, sesuai bukti transfer. Belum dicocokkan dengan {item.kind === 'BANK' ? 'bank' : 'penyedia'}.</span></>
        : <span className="text-muted-foreground">Tidak dicantumkan</span>}</Row>
    </dl>}

    {item.kind === 'QRIS' && <>
      {item.attachment && <button type="button" onClick={onView} className="group relative block w-full overflow-hidden rounded-lg border bg-white" aria-label="Perbesar gambar QRIS">
        {/* eslint-disable-next-line @next/next/no-img-element -- authenticated file route */}
        <img src={fileUrl(item.attachment.id, { thumb: true })} alt="Gambar QRIS yang dilaporkan" className="mx-auto max-h-64 object-contain" loading="lazy" />
        <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100 motion-reduce:transition-none"><ZoomIn className="size-6" /></span>
      </button>}
      {item.details && <dl className="divide-y rounded-lg border text-sm">
        <Row label="Nama merchant"><span className="font-medium">{item.details.ownerName}</span></Row>
        {item.details.city && <Row label="Kota">{item.details.city}</Row>}
      </dl>}
      {item.details && <p className="text-xs text-muted-foreground">Nama dan kota tertulis di dalam kode QRIS, bisa berbeda dari pemilik sebenarnya.</p>}
    </>}

    {locked && <p className="flex gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground"><Lock className="size-4 shrink-0" />
      {signedIn ? 'Verifikasi email untuk melihat nomor lengkap' : 'Masuk dengan email terverifikasi untuk melihat nomor lengkap'}{item.kind === 'QRIS' ? ', gambar QRIS,' : ''} dan nama penerima.</p>}

    {item.kind === 'WEBSITE' && <SiteCard id={item.id} />}

    {item.kind === 'SOCIAL' && item.provider && profileUrl[item.provider] && <a {...external} href={profileUrl[item.provider](item.label.replace(/^@/, ''))}
      className="flex items-center gap-3 rounded-lg border p-3 hover:border-primary">
      <span className="min-w-0 flex-1"><span className="block font-medium">Buka profil di {item.providerLabel}</span>
        <span className="block truncate text-xs text-muted-foreground">{item.label}</span></span><ExternalLink className="size-4 text-primary" />
    </a>}

    {item.kind !== 'QRIS' && item.attachment && <FilePreview file={item.attachment} onView={onView} />}

    {item.seenIn && (item.seenIn.reports > 0
      ? <p className="flex gap-2 rounded-lg border border-warning/40 bg-warning-surface p-3 text-xs"><AlertTriangle className="size-4 shrink-0 text-warning" />
        <span>Juga muncul di <b>{item.seenIn.reports} laporan lain</b>{item.seenIn.loss > 0 && <> dengan total kerugian dilaporkan <b>{rupiah(item.seenIn.loss)}</b></>}.</span></p>
      : <p className="text-xs text-muted-foreground">Belum muncul di laporan lain.</p>)}
  </div>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 p-2.5"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}

function FilePreview({ file, onView }: { file: NonNullable<IntelItem['attachment']>; onView(): void }) {
  if (isMedia(file)) {
    const video = file.mime.startsWith('video/');
    return <button type="button" onClick={onView} className="group relative block w-full overflow-hidden rounded-lg border bg-black" aria-label={'Perbesar ' + file.name}>
      {video ? <video src={fileUrl(file.id) + '#t=0.5'} preload="metadata" muted playsInline className="max-h-56 w-full object-contain" />
        // eslint-disable-next-line @next/next/no-img-element -- authenticated file route
        : <img src={fileUrl(file.id, { thumb: true })} alt={file.name} className="max-h-56 w-full object-contain" loading="lazy" />}
      <span className="absolute inset-0 grid place-items-center bg-black/0 text-white transition group-hover:bg-black/35 motion-reduce:transition-none">
        {video ? <span className="grid size-11 place-items-center rounded-full bg-black/55"><Play className="size-5 translate-x-px" /></span> : <ZoomIn className="size-6 opacity-0 group-hover:opacity-100" />}
      </span>
    </button>;
  }
  return <a href={fileUrl(file.id, { download: true })} className="flex items-center gap-3 rounded-lg border p-3 hover:border-primary">
    <FileText className="size-8 shrink-0 text-primary" />
    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{file.name}</span><span className="text-xs text-muted-foreground">{fileSize(file.size)}</span></span>
    <Download className="size-4 text-primary" />
  </a>;
}

/** The server fetches the page once and returns only text, so the reader's browser never contacts the reported site. */
function SiteCard({ id }: { id: string }) {
  const [preview, setPreview] = useState<SitePreview | null>();
  useEffect(() => {
    const controller = new AbortController();
    api<SitePreview>(`/intel/${id}/preview`, { signal: controller.signal }).then(setPreview).catch(() => { if (!controller.signal.aborted) setPreview(null); });
    return () => controller.abort();
  }, [id]);
  if (preview === undefined) return <div className="h-24 animate-pulse rounded-lg border bg-muted/40 motion-reduce:animate-none" aria-label="Memuat pratinjau situs" />;
  if (!preview) return <p className="text-xs text-muted-foreground">Pratinjau situs belum tersedia.</p>;
  const host = new URL(preview.finalUrl ?? preview.url).host;
  const bare = (url: string) => new URL(url).host.replace(/^www\./, '');
  const moved = preview.finalUrl && bare(preview.finalUrl) !== bare(preview.url) ? new URL(preview.finalUrl).host : null;
  return <div className="space-y-2">
    <div className="rounded-lg border p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Globe className="size-3.5" /> {preview.siteName ?? host}</p>
      {preview.reachable ? <>
        <p className="mt-1 font-semibold leading-snug">{preview.title ?? 'Tanpa judul'}</p>
        {preview.description && <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{preview.description}</p>}
      </> : <p className="mt-1 font-medium">Situs tidak bisa diakses saat diperiksa</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {preview.reachable && <span className="st-chip" data-tone={preview.status && preview.status < 400 ? 'primary' : 'warning'}>{preview.status && preview.status < 400 ? 'Aktif' : 'HTTP ' + preview.status}</span>}
        {preview.secure === false && <span className="st-chip" data-tone="warning"><LockOpen className="size-3" /> Tanpa HTTPS</span>}
        {preview.certificateValid === false && <span className="st-chip" data-tone="danger"><ShieldAlert className="size-3" /> Sertifikat tidak valid</span>}
        {moved && <span className="st-chip" data-tone="warning">Dialihkan ke {moved}</span>}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Diperiksa {formatDate(preview.checkedAt)} oleh server ScamTracker.</p>
    </div>
    <a {...external} href={preview.url} className="flex items-center gap-1.5 text-xs text-warning underline">
      <ExternalLink className="size-3.5" /> Buka situs (hati-hati, jangan isi data atau bayar apa pun)
    </a>
  </div>;
}
