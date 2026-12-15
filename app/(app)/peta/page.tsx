'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { DistrictMap, mapColors, type Region } from '@/components/app/district-map';
import { ReportCard } from '@/components/app/report-card';
import { Page, PageHeader } from '@/components/app/shell';
import { errorMessage, useApi } from '@/lib/api';
import { number } from '@/lib/format';
import type { ReportSummary } from '@/lib/types';
import { SlideIndicator } from '@/components/motion/slide-indicator';

type MapData = { period: string; total: number; unknownCount: number; districts: Region[] };

export default function MapPage() {
  const [period, setPeriod] = useState<'90d' | 'all'>('90d');
  const [selected, setSelected] = useState<string>();
  const { data, error } = useApi<MapData>('/map?period=' + period);
  const reports = useApi<{ items: ReportSummary[] }>(selected ? `/map/${selected}/reports?period=${period}` : null);
  const region = data?.districts.find(d => d.code === selected);
  return (
    <Page wide>
      <PageHeader eyebrow="Peta sebaran" title="Peta laporan"
        description="Titik peta muncul otomatis dari informasi Lokasi di canvas laporan. Pilih wilayah untuk melihat laporannya." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="st-tabs !inline-flex" role="tablist" aria-label="Periode">
          <SlideIndicator />
          {([['90d', '90 hari terakhir'], ['all', 'Semua waktu']] as const).map(([value, label]) =>
            <button key={value} type="button" role="tab" aria-selected={period === value} onClick={() => { setPeriod(value); setSelected(undefined); }}>{label}</button>)}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Legenda">
          {[[mapColors.low, '1–3 laporan'], [mapColors.medium, '4–9'], [mapColors.high, '10+']].map(([color, label]) =>
            <span key={label} className="flex items-center gap-1.5"><i className="size-3 rounded-sm" style={{ background: color }} />{label}</span>)}
        </div>
      </div>
      {error ? <p role="alert" className="mb-3 text-sm text-destructive">{errorMessage(error)}</p> : null}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <DistrictMap regions={data?.districts} selected={selected} choose={setSelected} />
        <aside className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="st-card p-4"><p className="text-xs text-muted-foreground">Laporan tayang</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data ? number.format(data.total) : '–'}</p></div>
            <div className="st-card p-4"><p className="text-xs text-muted-foreground">Tanpa lokasi</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data ? number.format(data.unknownCount) : '–'}</p></div>
          </div>
          {selected ? <section className="space-y-3">
            <h2 className="flex items-center gap-2 font-semibold"><MapPin className="size-4 text-primary" />{region?.name ?? 'Wilayah terpilih'}</h2>
            {!region && <p className="text-sm text-muted-foreground">Belum ada laporan di wilayah ini untuk periode yang dipilih.</p>}
            {reports.data?.items.map(r => <ReportCard key={r.code} report={r} />)}
          </section> : <section className="st-card overflow-hidden">
            <h2 className="border-b px-4 py-3 font-semibold">Wilayah teratas</h2>
            {data && !data.districts.length && <p className="p-4 text-sm text-muted-foreground">Belum ada laporan dengan lokasi untuk periode ini.</p>}
            <ul className="max-h-[26rem] divide-y overflow-y-auto">{data?.districts.map(d => <li key={d.code}>
              <button type="button" onClick={() => setSelected(d.code)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-muted">
                <span><span className="block text-sm font-medium">{d.name}</span><span className="text-xs text-muted-foreground">{d.province}</span></span>
                <span className="font-semibold tabular-nums">{number.format(d.count)}</span></button></li>)}</ul>
          </section>}
        </aside>
      </div>
    </Page>
  );
}
