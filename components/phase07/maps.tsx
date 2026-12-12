'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Map as LibreMap, GeoJSONSource, ExpressionSpecification } from 'maplibre-gl';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { CaseEvent } from '@/contracts/cases-v1';
import type { Page } from '@/components/cases/api';
import { DistrictCanvas, mapColors as colors } from './map-fallback';
import { FormMessage, PageHeading, phaseError, phaseRequest, phaseWrite, usePhaseData } from './api';

type District = { code: string; name: string; province: string };
type Region = District & { count: number };
type Location = { id: string; district: string | null; precision: 'exact' | 'estimated' | 'unknown'; source: string;
  latitude: number | null; longitude: number | null; region: District | null; eventId: string | null; snapshotVersion: number };
type Incident = { id: string; district: string | null; reports: string[]; updated_at: string };
type Position = { longitude: number; latitude: number };
const emptyPoints: Position[] = [];
const emptyRegions: Region[] = [];
const attribution = '© OpenStreetMap contributors';
const number = Intl.NumberFormat('id-ID');

function DistrictMap({ regions = emptyRegions, points = emptyPoints, selected, choose }: {
  regions?: Region[]; points?: Position[]; selected?: string; choose?(code: string): void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const map = useRef<LibreMap | null>(null);
  const onChoose = useRef(choose);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { onChoose.current = choose; }, [choose]);

  useEffect(() => {
    let active = true;
    void import('maplibre-gl').then(({ Map, NavigationControl, setWorkerUrl }) => {
      if (!active || !target.current) return;
      setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());
      const current = new Map({
        container: target.current, bounds: [[94.5, -11.5], [141.2, 6.8]], fitBoundsOptions: { padding: 16, duration: 0 },
        attributionControl: false, scrollZoom: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        renderWorldCopies: false, minZoom: 1.4, maxZoom: 14,
        style: { version: 8, sources: {}, layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#f3f7f8' } }] },
      });
      map.current = current;
      current.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      current.on('error', event => {
        if (!active) return;
        if (!current.getSource('districts') || 'sourceId' in event && event.sourceId === 'districts') setFailed(true);
      });
      current.on('load', () => {
        if (!active) return;
        current.addSource('districts', { type: 'geojson', data: '/maps/indonesia-districts.geojson', promoteId: 'code' });
        current.addLayer({ id: 'district-fill', type: 'fill', source: 'districts', paint: { 'fill-color': colors.inactive } });
        current.addLayer({ id: 'district-outline', type: 'line', source: 'districts', paint: { 'line-color': '#8aa7a5', 'line-width': 0.5 } });
        current.addSource('case-points', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        current.addLayer({ id: 'case-markers', type: 'circle', source: 'case-points',
          paint: { 'circle-radius': 6, 'circle-color': '#0f615b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
        current.on('click', 'district-fill', event => {
          const code = event.features?.[0]?.properties?.code;
          if (typeof code === 'string') onChoose.current?.(code);
        });
        setReady(true);
      });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const instance = map.current;
    if (failed || !ready || !instance) return;
    const fill: ExpressionSpecification = ['case',
      ['in', ['get', 'code'], ['literal', regions.filter(region => region.count > 9).map(region => region.code)]], colors.high,
      ['in', ['get', 'code'], ['literal', regions.filter(region => region.count > 3).map(region => region.code)]], colors.medium,
      ['in', ['get', 'code'], ['literal', regions.map(region => region.code)]], colors.low, colors.inactive,
    ];
    instance.setPaintProperty('district-fill', 'fill-color', fill);
    instance.setPaintProperty('district-outline', 'line-width', selected
      ? ['case', ['==', ['get', 'code'], selected], 2.25, 0.5] : 0.5);
    instance.setPaintProperty('district-outline', 'line-color', selected
      ? ['case', ['==', ['get', 'code'], selected], '#0e4948', '#8aa7a5'] : '#8aa7a5');
    const rendered = instance.getSource('case-points') as GeoJSONSource;
    void rendered.setData({ type: 'FeatureCollection', features: points.map(point => ({
      type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [point.longitude, point.latitude] },
    })) });
  }, [failed, points, ready, regions, selected]);

  return <figure className="min-w-0 overflow-hidden rounded-xl border bg-card">
    <div ref={target} aria-label="Peta batas kabupaten dan kota Indonesia" className={failed ? 'hidden' : 'h-[22rem] sm:h-[27rem]'} />
    {failed && <DistrictCanvas regions={regions} points={points} selected={selected} />}
    <figcaption className="flex flex-wrap justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
      <a className="underline" href="https://www.openstreetmap.org/copyright">{attribution}</a>
      <a className="underline" href="/maps/attribution.txt">Sumber data batas dan lisensi ODbL</a>
    </figcaption>
  </figure>;
}

export function PublicMap() {
  const [period, setPeriod] = useState<'90d' | 'all'>('90d');
  const [selected, setSelected] = useState<string>();
  const data = usePhaseData<{ period: string; unknown: number; regions: Region[] }>('/map/aggregates?period=' + period);
  const regions = data.value?.regions ?? emptyRegions;
  const district = regions.find(item => item.code === selected);
  return <section className="space-y-5">
    <PageHeading title="Peta kejadian" description="Lihat jumlah kejadian dari laporan terpublikasi per kabupaten atau kota." />
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" aria-pressed={period === '90d'} variant={period === '90d' ? 'default' : 'outline'} onClick={() => { setPeriod('90d'); setSelected(undefined); }}>90 hari terakhir</Button>
      <Button type="button" aria-pressed={period === 'all'} variant={period === 'all' ? 'default' : 'outline'} onClick={() => { setPeriod('all'); setSelected(undefined); }}>Semua waktu</Button>
    </div>
    <FormMessage error={data.error} />
    {data.error && <Button variant="outline" onClick={data.reload}>Coba lagi</Button>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(17rem,1fr)]">
      <div className="space-y-2">
        <DistrictMap regions={regions} selected={selected} choose={code => setSelected(code)} />
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Legenda peta">
          {([{ color: colors.low, label: '1–3' }, { color: colors.medium, label: '4–9' }, { color: colors.high, label: '10+' }]).map(item =>
            <span className="inline-flex items-center gap-1.5" key={item.label}><i className="size-3 rounded-sm" style={{ background: item.color }} aria-hidden="true" /> {item.label} kejadian</span>)}
        </div>
      </div>
      <aside className="min-w-0 space-y-3" aria-label="Daftar agregat">
        <div className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Lokasi belum diketahui</h2>
          <p className="mt-1 text-sm text-muted-foreground">{data.value ? number.format(data.value.unknown) + ' kejadian' : 'Memuat jumlah…'}</p></div>
        {selected && <p role="status" className="rounded-lg border bg-secondary/40 p-3 text-sm">{district
          ? district.name + ' · ' + number.format(district.count) + ' kejadian' : 'Belum ada kejadian terpublikasi di wilayah yang dipilih.'}</p>}
        <section className="overflow-hidden rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 font-semibold">Kabupaten dan kota</h2>
          {!data.value && !data.error && <p role="status" className="p-4 text-sm text-muted-foreground">Memuat wilayah…</p>}
          {data.value && !regions.length && <p className="p-4 text-sm text-muted-foreground">Belum ada kejadian dengan wilayah yang diketahui untuk periode ini.</p>}
          <ul className="max-h-80 divide-y overflow-auto">
            {regions.map(item => <li key={item.code}>
              <button type="button" aria-pressed={item.code === selected} onClick={() => setSelected(item.code)}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-muted">
                <span><span className="block text-sm font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{item.province}</span></span>
                <span className="text-sm tabular-nums">{number.format(item.count)} <span className="sr-only">kejadian</span></span>
              </button></li>)}
          </ul>
        </section>
      </aside>
    </div>
  </section>;
}

function DistrictPicker({ districts, value, onChange }: { districts: District[]; value?: string; onChange?(value: string): void }) {
  return <label className="grid gap-1.5 text-sm font-medium">Kabupaten atau kota
    <NativeSelect name="district" className="w-full" value={value} onChange={onChange ? event => onChange(event.target.value) : undefined}>
      <NativeSelectOption value="">Lokasi belum diketahui</NativeSelectOption>
      {districts.map(district => <NativeSelectOption key={district.code} value={district.code}>{district.name} · {district.province}</NativeSelectOption>)}
    </NativeSelect>
  </label>;
}

export function PrivateMap({ id, editable, events, version }: {
  id: string; editable: boolean; events: CaseEvent[]; version: number;
}) {
  const path = '/cases/' + id + '/locations';
  const locations = usePhaseData<Page<Location>>(path);
  const districts = usePhaseData<{ items: District[] }>(editable ? '/map/districts' : null);
  const [extra, setExtra] = useState<Location[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const coordinate = (field: string) => String(data.get(field) ?? '').trim() ? Number(data.get(field)) : null;
    setBusy(true); setError(''); setNotice('');
    try {
      await phaseWrite(path, 'POST', { precision: data.get('precision'), district: data.get('district') || null, source: data.get('source'),
        latitude: coordinate('latitude'), longitude: coordinate('longitude'), eventId: data.get('event') || undefined, expectedVersion: version });
      form.reset(); setShow(false); setNotice('Observasi privat tersimpan.'); locations.reload(); setExtra([]); setCursor(undefined);
    } catch (error) { setError(phaseError(error)); }
    finally { setBusy(false); }
  }
  async function more() {
    try {
      const result = await phaseRequest<Page<Location>>(path + '?cursor=' + (cursor ?? locations.value?.nextCursor));
      setExtra(current => [...current, ...result.items]); setCursor(result.nextCursor ?? ''); setError('');
    } catch (error) { setError(phaseError(error)); }
  }
  const observations = [...(locations.value?.items ?? []), ...extra];
  const points = observations.flatMap(item => item.latitude === null || item.longitude === null ? [] :
    [{ latitude: item.latitude, longitude: item.longitude }]);

  return <section className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-lg font-semibold">Lokasi kasus</h2><p className="text-sm text-muted-foreground">Observasi dan sumber hanya tersedia bagi anggota kasus.</p></div>
      {editable && <Button onClick={() => setShow(value => !value)} aria-expanded={show}><MapPin aria-hidden="true" /> Tambah lokasi</Button>}
    </div>
    <FormMessage error={error || locations.error || districts.error} message={notice} />
    {show && <form onSubmit={submit} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
      <DistrictPicker districts={districts.value?.items ?? []} />
      <label className="grid gap-1.5 text-sm font-medium">Kejadian terkait
        <NativeSelect className="w-full" name="event">
          <NativeSelectOption value="">Observasi umum</NativeSelectOption>
          {events.map(event => <NativeSelectOption value={event.id} key={event.id}>{event.title}</NativeSelectOption>)}
        </NativeSelect>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Presisi lokasi
        <NativeSelect className="w-full" name="precision" defaultValue="estimated">
          <NativeSelectOption value="estimated">Perkiraan</NativeSelectOption><NativeSelectOption value="exact">Pasti</NativeSelectOption>
          <NativeSelectOption value="unknown">Belum diketahui</NativeSelectOption>
        </NativeSelect>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Lintang (opsional)<Input name="latitude" type="number" step="any" min={-12} max={7} /></label>
      <label className="grid gap-1.5 text-sm font-medium">Bujur (opsional)<Input name="longitude" type="number" step="any" min={94} max={142} /></label>
      <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">Catatan sumber<Input name="source" maxLength={240} required /></label>
      <div><Button type="submit" disabled={busy}>Simpan lokasi</Button></div>
    </form>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
      <DistrictMap points={points} />
      <ul className="divide-y rounded-xl border bg-card">
        {locations.value?.items.length === 0 && <li className="p-4 text-sm text-muted-foreground">Belum ada observasi lokasi.</li>}
        {observations.map(item => <li key={item.id} className="space-y-1 p-4">
          <h3 className="font-medium">{item.region?.name ?? 'Lokasi belum diketahui'}</h3>
          <p className="text-sm text-muted-foreground">{{ exact: 'Pasti', estimated: 'Perkiraan', unknown: 'Belum diketahui' }[item.precision]}</p>
          {item.eventId && <p className="text-sm">{events.find(event => event.id === item.eventId)?.title ?? 'Kejadian pada versi ' + item.snapshotVersion}</p>}
          {item.latitude !== null && <p className="text-xs tabular-nums">{item.latitude}, {item.longitude}</p>}
          <p className="break-words text-sm">{item.source}</p>
        </li>)}
      </ul>
    </div>
    {(cursor ?? locations.value?.nextCursor) && <Button variant="outline" onClick={more}>Muat lokasi lainnya</Button>}
  </section>;
}

export function MapModeration() {
  const districts = usePhaseData<{ items: District[] }>('/map/districts');
  const incidents = usePhaseData<Page<Incident>>('/admin/map/incidents');
  const [editing, setEditing] = useState<Incident>();
  const [district, setDistrict] = useState('');
  const [extra, setExtra] = useState<Incident[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError(''); setNotice(''); setBusy(true);
    try {
      await phaseWrite('/admin/map/incidents', 'POST', {
        incidentId: editing?.id, district: district || null, reason: values.get('reason'),
        reports: String(values.get('reports') ?? '').split(/[\s,]+/).filter(Boolean),
      });
      form.reset(); setEditing(undefined); setDistrict(''); setNotice('Keputusan kejadian dicatat.');
      incidents.reload(); setExtra([]); setCursor(undefined);
    } catch (error) { setError(phaseError(error)); }
    finally { setBusy(false); }
  }
  async function more() {
    try {
      const result = await phaseRequest<Page<Incident>>('/admin/map/incidents?cursor=' + (cursor ?? incidents.value?.nextCursor));
      setExtra(old => [...old, ...result.items]); setCursor(result.nextCursor ?? ''); setError('');
    } catch (error) { setError(phaseError(error)); }
  }
  const names = new Map(districts.value?.items.map(item => [item.code, item.name]));
  return <section className="space-y-4">
    <PageHeading title="Kejadian peta" description="Gabungkan laporan yang membahas kejadian yang sama dan tentukan wilayah agregat publik." />
    <FormMessage error={error || districts.error || incidents.error} message={notice} />
    <div className="grid gap-4 lg:grid-cols-[minmax(18rem,0.85fr)_minmax(0,1fr)]">
      <form onSubmit={save} key={editing?.id ?? 'new'} className="space-y-3 self-start rounded-xl border bg-card p-4">
        <h2 className="font-semibold">{editing ? 'Ubah kejadian' : 'Kelompok kejadian baru'}</h2>
        <DistrictPicker districts={districts.value?.items ?? []} value={district} onChange={setDistrict} />
        <label className="grid gap-1.5 text-sm font-medium">ID laporan yang pernah disetujui
          <Textarea name="reports" required maxLength={1900} defaultValue={editing?.reports.join('\n')} rows={4} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Alasan pengelompokan atau perubahan
          <Textarea required name="reason" minLength={4} maxLength={600} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>Simpan keputusan peta</Button>
          {editing && <Button type="button" variant="ghost" onClick={() => { setEditing(undefined); setDistrict(''); }}>Batal</Button>}
        </div>
      </form>
      <div className="space-y-2">
        <ul className="divide-y rounded-xl border bg-card">
          {(incidents.value?.items ?? []).concat(extra).map(item => <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 p-4">
            <div className="min-w-0"><h3 className="font-medium">{item.district ? names.get(item.district) ?? item.district : 'Lokasi belum diketahui'}</h3>
              <ul className="space-y-0.5 text-xs text-muted-foreground">{item.reports.map(report => <li className="break-all" key={report}>{report}</li>)}</ul></div>
            <Button size="sm" variant="outline" onClick={() => { setDistrict(item.district ?? ''); setEditing(item); }}>Ubah kejadian</Button>
          </li>)}
          {incidents.value?.items.length === 0 && <li className="p-4 text-sm text-muted-foreground">Belum ada kejadian.</li>}
        </ul>
        {(cursor ?? incidents.value?.nextCursor) && <Button variant="outline" onClick={more}>Muat kejadian lainnya</Button>}
      </div>
    </div>
  </section>;
}
