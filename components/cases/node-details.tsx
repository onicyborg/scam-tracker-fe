'use client';

import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Barcode, CalendarDays, FileImage, FileText, Globe, Landmark, MapPin, MessageCircle, Paperclip, Phone, UserRound, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { reportRequest } from '@/components/reports/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { CaseNode, NodeAttachment, NodeDetail, Source } from '@/contracts/cases-v1';

type Kind = CaseNode['kind'];
export const nodeIcons = {
  BANK: Landmark, WALLET: Wallet, QRIS: Barcode, WEBSITE: Globe, SOCIAL: MessageCircle,
  EVIDENCE: Paperclip, EVENT: CalendarDays, LOCATION: MapPin, PHONE: Phone, PERSON: UserRound, OTHER: FileText,
} satisfies Record<Kind, typeof MapPin>;

const detailLabels: Record<Exclude<Kind, 'LOCATION'>, string> = {
  BANK: 'Nomor rekening', WALLET: 'Nomor ponsel dompet digital', QRIS: 'NMID atau referensi QRIS',
  WEBSITE: 'Tautan situs web', SOCIAL: 'Tautan akun media sosial', PHONE: 'Nomor telepon',
  EVIDENCE: 'Keterangan bukti', EVENT: 'Ringkasan kejadian', PERSON: 'Keterangan tentang pihak yang disebut', OTHER: 'Deskripsi catatan',
};
const emptyRegions: [] = [];
const DistrictCanvas = dynamic(() => import('@/components/phase07/map-fallback').then(module => module.DistrictCanvas), {
  loading: () => <p role="status" className="text-sm text-muted-foreground">Memuat peta…</p>,
});
const mapAttribution = <a className="text-[10px] text-muted-foreground underline" href="/maps/attribution.txt">© OpenStreetMap contributors</a>;

export function NodeDetailFields({ kind, detail, attachment, fromPhoto }: {
  kind: Kind; detail?: NodeDetail | null; attachment?: NodeAttachment; fromPhoto?: boolean;
}) {
  if (kind === 'LOCATION') return <LocationFields detail={detail && 'latitude' in detail ? detail : undefined} />;
  if (kind === 'QRIS' || kind === 'EVIDENCE') {
    const images = 'image/jpeg,image/png,image/webp';
    return <label className="grid gap-1.5 text-sm font-medium">
      {kind === 'QRIS' ? 'Gambar QRIS' : 'Lampiran bukti'}
      <Input type="file" name="attachment" accept={kind === 'QRIS' ? images : images + ',application/pdf'}
        required={!attachment && !(kind === 'EVIDENCE' && fromPhoto)} />
      <span className="break-all text-xs font-normal text-muted-foreground">
        {attachment ? attachment.name : kind === 'EVIDENCE' && fromPhoto ? 'Foto dari percakapan terpilih' : 'Maksimal 8 MiB.'}
      </span>
    </label>;
  }
  const initial = detail && 'text' in detail ? detail.text : '';
  const label = detailLabels[kind];
  const multiline = kind === 'EVENT' || kind === 'PERSON' || kind === 'OTHER';
  return <label className="grid gap-1.5 text-sm font-medium">{label}{kind === 'OTHER' ? '' : ' (opsional)'}
    {multiline ? <Textarea name="detail" required={kind === 'OTHER'} rows={3} maxLength={500} defaultValue={initial} />
      : <Input name="detail" maxLength={500} defaultValue={initial}
          placeholder={kind === 'WEBSITE' ? 'https://contoh.id' : kind === 'SOCIAL' ? 'https://instagram.com/namaakun'
            : kind === 'PHONE' || kind === 'WALLET' ? '+6281234567890' : undefined}
          type={kind === 'WEBSITE' || kind === 'SOCIAL' ? 'url' : kind === 'PHONE' || kind === 'WALLET' ? 'tel' : 'text'}
          pattern={kind === 'BANK' ? '[0-9]{4,32}' : kind === 'PHONE' || kind === 'WALLET' ? '\\+?[0-9][0-9 \\(\\)\\-]{5,24}' : undefined}
          inputMode={kind === 'BANK' ? 'numeric' : undefined} />}
  </label>;
}

function LocationFields({ detail }: { detail?: Extract<NodeDetail, { latitude: number }> }) {
  const [latitude, setLatitude] = useState(detail?.latitude.toString() ?? '');
  const [longitude, setLongitude] = useState(detail?.longitude.toString() ?? '');
  const [locating, setLocating] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  function pick(point: { latitude: number; longitude: number }) {
    setLatitude(point.latitude.toFixed(6));
    setLongitude(point.longitude.toFixed(6));
  }
  function locate() {
    if (!navigator.geolocation) {
      setError('Lokasi perangkat tidak tersedia. Pilih titik atau masukkan koordinat.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      pick(coords);
      setLocating(false);
    }, () => {
      setError('Lokasi perangkat gagal diambil. Pilih titik atau masukkan koordinat.');
      setLocating(false);
    }, { timeout: 10000 });
  }
  const points = latitude && longitude ? [{ latitude: Number(latitude), longitude: Number(longitude) }] : [];
  return <fieldset data-map-expanded={showMap && expanded} className="space-y-2 rounded-lg border p-3">
    <legend className="px-1 text-sm font-medium">Titik lokasi</legend>
    <Button type="button" size="sm" variant="outline" aria-expanded={showMap} onClick={() => setShowMap(value => !value)}>
      {showMap ? 'Tutup peta' : 'Pilih di peta'}
    </Button>
    {showMap && <>
      <Button type="button" size="sm" variant="ghost" aria-pressed={expanded} onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Perkecil peta' : 'Perbesar peta'}
      </Button>
      <p className="text-xs text-muted-foreground">Klik peta untuk memilih titik.</p>
      <DistrictCanvas regions={emptyRegions} points={points} onPick={pick} compact />
      {mapAttribution}
    </>}
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1 text-sm"> Lintang
        <Input name="latitude" type="number" min={-90} max={90} step="any" required={!!longitude} value={latitude} onChange={event => setLatitude(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm"> Bujur
        <Input name="longitude" type="number" min={-180} max={180} step="any" required={!!latitude} value={longitude} onChange={event => setLongitude(event.target.value)} />
      </label>
    </div>
    <Button type="button" size="sm" variant="outline" disabled={locating} onClick={locate}>{locating ? 'Mengambil lokasi…' : 'Gunakan lokasi saat ini'}</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </fieldset>;
}

export function NodePreview({ detail, imageSource, attachment, attachmentUrl, full = false }: {
  detail?: NodeDetail | null; imageSource?: Source; attachment?: NodeAttachment; attachmentUrl?: string; full?: boolean;
}) {
  return <>
    {detail && ('text' in detail
      ? <p className={'mt-2 whitespace-pre-wrap break-all rounded bg-muted/65 px-2 py-1.5 text-sm text-foreground ' + (full ? '' : 'line-clamp-3')}>{detail.text}</p>
      : <LocationPreview {...detail} />)}
    {attachment && <AttachmentPreview attachment={attachment} url={attachmentUrl} full={full} />}
    {!attachment && imageSource && <ImagePreview source={imageSource} />}
  </>;
}

function AttachmentPreview({ attachment, url, full }: { attachment: NodeAttachment; url?: string; full: boolean }) {
  const image = attachment.mime.startsWith('image/');
  const Icon = image ? FileImage : FileText;
  const size = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(attachment.size / 1024);
  return <figure className="mt-2 space-y-2">
    {image && url && <Image unoptimized src={url} width={480} height={320} draggable={false}
      className={'w-full rounded border bg-muted object-contain ' + (full ? 'max-h-[55dvh]' : 'aspect-video')}
      alt={'Pratinjau ' + attachment.name} />}
    <figcaption className="flex items-start gap-2 text-xs">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
      <span className="min-w-0">
        <span className="block break-all font-medium">{attachment.name}</span>
        <span className="text-muted-foreground">{image ? 'Gambar' : 'PDF'} · {size} KiB</span>
      </span>
    </figcaption>
    {full && url && <a className="text-sm text-primary underline" href={url} target="_blank" rel="noreferrer">Buka lampiran</a>}
  </figure>;
}

function LocationPreview({ latitude, longitude }: { latitude: number; longitude: number }) {
  // Bounds of indonesia-node-preview.webp in equirectangular projection.
  const left = (longitude - 93) / 50 * 100;
  const top = (8 - latitude) / 21 * 100;
  const withinPreview = left >= 0 && left <= 100 && top >= 0 && top <= 100;
  return <figure className="mt-2 overflow-hidden rounded border">
    {withinPreview && <div className="relative aspect-[12/5] bg-muted">
      <Image unoptimized src="/maps/indonesia-node-preview.webp" width={240} height={100}
        draggable={false} className="block h-auto w-full" alt="" />
      <MapPin aria-hidden="true" className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-[calc(100%-1px)] fill-primary text-primary-foreground"
        style={{ left: `${left}%`, top: `${top}%` }} />
    </div>}
    <figcaption className="nodrag px-2 py-1 text-xs tabular-nums">
      <span className="flex items-center gap-1">
        {!withinPreview && <MapPin aria-hidden="true" className="size-3 shrink-0 text-primary" />}
        {latitude}, {longitude}
      </span>
      {withinPreview && mapAttribution}
    </figcaption>
  </figure>;
}

function ImagePreview({ source }: { source: Source }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let active = true;
    async function load() {
      if (source.kind === 'message') {
        const post = await reportRequest<{ photo?: boolean }>('/posts/' + source.id);
        if (active && post.photo) setUrl('/api/v1/posts/' + source.id + '/photo');
      } else if (source.kind === 'evidence') {
        const path = '/evidence/' + source.id;
        const evidence = await reportRequest<{ mime: string; status: string }>(path + '/status');
        if (!active || evidence.status !== 'CLEAN' || !evidence.mime.startsWith('image/')) return;
        const access = await reportRequest<{ url: string }>(path + '/access');
        if (active) setUrl(access.url);
      }
    }
    void load().catch(() => {});
    return () => { active = false; };
  }, [source]);
  return url && <Image unoptimized src={url} width={220} height={128} draggable={false}
    className="mt-2 aspect-video w-full rounded border bg-muted object-contain" alt="Pratinjau gambar bukti" onError={() => setUrl(undefined)} />;
}
