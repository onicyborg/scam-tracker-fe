'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { DistrictCanvas } from '@/components/phase07/map-fallback';
import { reportRequest } from '@/components/reports/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { CaseNode, NodeDetail, Source } from '@/contracts/cases-v1';

type Kind = CaseNode['kind'];
const detailLabels: Record<Exclude<Kind, 'LOCATION'>, string> = {
  BANK: 'Nomor rekening', WALLET: 'Nomor ponsel dompet digital', QRIS: 'NMID atau referensi QRIS',
  WEBSITE: 'Tautan situs web', SOCIAL: 'Tautan akun media sosial', PHONE: 'Nomor telepon',
  EVIDENCE: 'Keterangan bukti', EVENT: 'Ringkasan kejadian', PERSON: 'Keterangan tentang pihak yang disebut', OTHER: 'Isi catatan',
};
const emptyRegions: [] = [];
const mapAttribution = <a className="text-[10px] text-muted-foreground underline" href="/maps/attribution.txt">© OpenStreetMap contributors</a>;

export function NodeDetailFields({ kind, detail }: { kind: Kind; detail?: NodeDetail | null }) {
  if (kind === 'LOCATION') return <LocationFields detail={detail && 'latitude' in detail ? detail : undefined} />;
  const initial = detail && 'text' in detail ? detail.text : '';
  const label = detailLabels[kind];
  const multiline = kind === 'EVENT' || kind === 'PERSON' || kind === 'OTHER' || kind === 'EVIDENCE';
  return <label className="grid gap-1.5 text-sm font-medium">{label} (opsional)
    {multiline ? <Textarea name="detail" rows={3} maxLength={500} defaultValue={initial} />
      : <Input name="detail" maxLength={500} defaultValue={initial}
          type={kind === 'WEBSITE' || kind === 'SOCIAL' ? 'url' : kind === 'PHONE' || kind === 'WALLET' ? 'tel' : 'text'}
          pattern={kind === 'BANK' ? '[0-9]{4,32}' : kind === 'PHONE' || kind === 'WALLET' ? '\\+?[0-9][0-9 \\(\\)\\-]{5,24}' : undefined}
          inputMode={kind === 'BANK' ? 'numeric' : undefined} />}
  </label>;
}

function LocationFields({ detail }: { detail?: Extract<NodeDetail, { latitude: number }> }) {
  const [latitude, setLatitude] = useState(detail?.latitude.toString() ?? '');
  const [longitude, setLongitude] = useState(detail?.longitude.toString() ?? '');
  const [locating, setLocating] = useState(false);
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
  return <fieldset className="space-y-2 rounded-lg border p-3">
    <legend className="px-1 text-sm font-medium">Titik lokasi</legend>
    <p className="text-xs text-muted-foreground">Klik peta atau masukkan kedua koordinat.</p>
    <DistrictCanvas regions={emptyRegions} points={points} onPick={pick} compact />
    {mapAttribution}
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

export function NodePreview({ detail, imageSource }: { detail?: NodeDetail | null; imageSource?: Source }) {
  return <>
    {detail && ('text' in detail
      ? <p className="mt-2 line-clamp-3 break-all rounded bg-muted/65 px-2 py-1.5 text-xs text-foreground">{detail.text}</p>
      : <figure className="mt-2 overflow-hidden rounded border">
          <DistrictCanvas regions={emptyRegions} points={[detail]} compact />
          <figcaption className="nodrag px-2 py-1 text-xs tabular-nums">
            <span className="block">{detail.latitude}, {detail.longitude}</span>
            {mapAttribution}
          </figcaption>
        </figure>)}
    {imageSource && <ImagePreview source={imageSource} />}
  </>;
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
