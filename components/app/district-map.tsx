'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as LibreMap, ExpressionSpecification } from 'maplibre-gl';
import { DistrictCanvas, mapColors as colors } from './map-fallback';

export type Region = { code: string; name: string; province: string; count: number };
const emptyRegions: Region[] = [];
export { colors as mapColors };

export function DistrictMap({ regions = emptyRegions, selected, choose, interactive = true, className = 'h-[24rem] sm:h-[32rem]' }: {
  regions?: Region[]; selected?: string; choose?(code: string): void; interactive?: boolean; className?: string;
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
        container: target.current, bounds: [[94.5, -11.5], [141.2, 6.8]], fitBoundsOptions: { padding: 12, duration: 0 },
        attributionControl: false, scrollZoom: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, interactive,
        renderWorldCopies: false, minZoom: 1.4, maxZoom: 12,
        style: { version: 8, sources: {}, layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#04121A' } }] },
      });
      map.current = current;
      if (interactive) current.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      current.on('error', event => { if (active && (!current.getSource('districts') || ('sourceId' in event && event.sourceId === 'districts'))) setFailed(true); });
      current.on('load', () => {
        if (!active) return;
        current.addSource('districts', { type: 'geojson', data: '/maps/indonesia-districts.geojson', promoteId: 'code' });
        current.addLayer({ id: 'district-fill', type: 'fill', source: 'districts', paint: { 'fill-color': colors.inactive } });
        current.addLayer({ id: 'district-outline', type: 'line', source: 'districts', paint: { 'line-color': '#1E3A4A', 'line-width': 0.4 } });
        current.on('click', 'district-fill', event => {
          const code = event.features?.[0]?.properties?.code;
          if (typeof code === 'string') onChoose.current?.(code);
        });
        current.on('mouseenter', 'district-fill', () => { current.getCanvas().style.cursor = 'pointer'; });
        current.on('mouseleave', 'district-fill', () => { current.getCanvas().style.cursor = ''; });
        setReady(true);
      });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; map.current?.remove(); map.current = null; };
  }, [interactive]);

  useEffect(() => {
    const instance = map.current;
    if (failed || !ready || !instance) return;
    const codes = (min: number) => regions.filter(r => r.count >= min).map(r => r.code);
    const fill: ExpressionSpecification = ['case',
      ['in', ['get', 'code'], ['literal', codes(10)]], colors.high,
      ['in', ['get', 'code'], ['literal', codes(4)]], colors.medium,
      ['in', ['get', 'code'], ['literal', codes(1)]], colors.low, colors.inactive];
    instance.setPaintProperty('district-fill', 'fill-color', fill);
    instance.setPaintProperty('district-outline', 'line-width', selected ? ['case', ['==', ['get', 'code'], selected], 2.5, 0.4] : 0.4);
    instance.setPaintProperty('district-outline', 'line-color', selected ? ['case', ['==', ['get', 'code'], selected], '#F8FAFC', '#1E3A4A'] : '#1E3A4A');
  }, [failed, ready, regions, selected]);

  return <figure className="min-w-0 overflow-hidden rounded-xl border bg-[#04121A]">
    <div ref={target} aria-label="Peta kabupaten dan kota di Indonesia" className={failed ? 'hidden' : className} />
    {failed && <DistrictCanvas regions={regions} points={[]} selected={selected} />}
    <figcaption className="flex flex-wrap justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
      <a className="underline" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
      <a className="underline" href="/maps/attribution.txt">Sumber batas wilayah (ODbL)</a>
    </figcaption>
  </figure>;
}
