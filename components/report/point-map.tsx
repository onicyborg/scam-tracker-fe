'use client';

import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as LibreMap, Marker as LibreMarker } from 'maplibre-gl';
import { ExternalLink, LocateFixed, MapPinOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type Point = { lat: number; lng: number };

/** Free OpenStreetMap vector tiles, no key. Only the map view is sent to the tile host, never who is looking or why. */
const STYLE = 'https://tiles.openfreemap.org/styles/dark';
const INDONESIA: [[number, number], [number, number]] = [[94.5, -11.5], [141.2, 6.8]];
/** The point is an estimate, so it is drawn as an area of about this radius rather than an exact pin. */
const RADIUS_M = 150;

let bounds: Promise<Record<string, [number, number, number, number]>> | undefined;
const districtBounds = () => bounds ??= fetch('/maps/district-bounds.json').then(r => r.json()).catch(() => { bounds = undefined; return {}; });

function area({ lat, lng }: Point) {
  const coordinates = Array.from({ length: 49 }, (_, i) => {
    const angle = (i / 48) * 2 * Math.PI;
    return [lng + (RADIUS_M / (111_320 * Math.cos(lat * Math.PI / 180))) * Math.cos(angle), lat + (RADIUS_M / 110_540) * Math.sin(angle)];
  });
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [coordinates] } };
}

/** Required credit for the tiles, shown under the map instead of over it. */
const Credit = () => <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer" className="underline">OpenFreeMap · © OpenStreetMap</a>;
const round = (value: number) => Math.round(value * 1000) / 1000;
export const osmLink = ({ lat, lng }: Point) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
export const formatPoint = ({ lat, lng }: Point) => `${Math.abs(lat).toFixed(3)}° ${lat < 0 ? 'LS' : 'LU'}, ${lng.toFixed(3)}° BT`;

/** One MapLibre map with the estimate area layer; `onReady` runs once the style has loaded. */
function useMap(container: React.RefObject<HTMLDivElement | null>, setup: { center?: Point; interactive: boolean }, onReady: (map: LibreMap, marker: typeof LibreMarker) => void) {
  const [failed, setFailed] = useState(false);
  const ready = useRef(onReady);
  useEffect(() => { ready.current = onReady; });
  const { interactive } = setup;
  const start = useRef(setup.center);
  useEffect(() => {
    let active = true;
    let map: LibreMap | undefined;
    void import('maplibre-gl').then(({ Map, Marker, NavigationControl, setWorkerUrl }) => {
      if (!active || !container.current) return;
      setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());
      const center = start.current;
      map = new Map({
        container: container.current, style: STYLE, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        cooperativeGestures: !interactive, maxZoom: 17, ...(center ? { center: [center.lng, center.lat], zoom: 14.5 } : { bounds: INDONESIA, fitBoundsOptions: { padding: 12 } }),
      });
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      map.on('error', event => { if (active && !map?.isStyleLoaded() && !('sourceId' in event)) setFailed(true); });
      map.on('load', () => {
        if (!active || !map) return;
        map.addSource('estimate', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'estimate-fill', type: 'fill', source: 'estimate', paint: { 'fill-color': '#2dd4bf', 'fill-opacity': 0.18 } });
        map.addLayer({ id: 'estimate-line', type: 'line', source: 'estimate', paint: { 'line-color': '#2dd4bf', 'line-width': 1.5, 'line-dasharray': [2, 1.5] } });
        ready.current(map, Marker);
      });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; map?.remove(); };
  }, [container, interactive]);
  return failed;
}

function dot() {
  const element = document.createElement('span');
  element.className = 'st-point-dot';
  return element;
}

/** Read-only preview of an approximate point. */
export function PointMap({ point, className }: { point: Point; className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const failed = useMap(container, { center: point, interactive: false }, (map, Marker) => {
    (map.getSource('estimate') as GeoJSONSource).setData(area(point));
    new Marker({ element: dot() }).setLngLat([point.lng, point.lat]).addTo(map);
  });
  return <figure className="overflow-hidden rounded-lg border bg-[#04121A]">
    {failed ? <div className={cn('grid place-items-center gap-1 p-4 text-center text-xs text-muted-foreground', className)}><MapPinOff className="size-5" /> Peta tidak dapat dimuat.</div>
      : <div ref={container} className={cn('h-44', className)} aria-label={'Peta titik perkiraan ' + formatPoint(point)} />}
    <figcaption className="space-y-0.5 border-t px-2.5 py-1.5 text-xs text-muted-foreground">
      <span className="flex flex-wrap items-center justify-between gap-x-2"><span className="font-mono">{formatPoint(point)} · ±{RADIUS_M} m</span>
        <a href={osmLink(point)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary underline">Buka peta <ExternalLink className="size-3" /></a></span>
      <span className="block text-[10px]"><Credit /></span>
    </figcaption>
  </figure>;
}

/** Click or drag to set an approximate point; the map jumps to the chosen city or regency first. */
export function PointPicker({ value, onChange, districtCode }: { value: Point | null; onChange(point: Point | null): void; districtCode?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LibreMap>(null);
  const marker = useRef<LibreMarker>(null);
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; });
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');

  const failed = useMap(container, { center: value ?? undefined, interactive: true }, (instance, Marker) => {
    map.current = instance;
    marker.current = new Marker({ element: dot(), draggable: true });
    marker.current.on('dragend', () => { const at = marker.current!.getLngLat(); change.current({ lat: round(at.lat), lng: round(at.lng) }); });
    instance.on('click', event => change.current({ lat: round(event.lngLat.lat), lng: round(event.lngLat.lng) }));
    instance.getCanvas().style.cursor = 'crosshair';
    draw(instance, value);
  });

  function draw(instance: LibreMap | null, point: Point | null) {
    if (!instance || !instance.getSource('estimate')) return;
    (instance.getSource('estimate') as GeoJSONSource).setData(point ? area(point) : { type: 'FeatureCollection', features: [] });
    if (point) marker.current?.setLngLat([point.lng, point.lat]).addTo(instance); else marker.current?.remove();
  }
  useEffect(() => { draw(map.current, value); }, [value]);

  // Zoom to the district when it changes and no point was set inside it yet.
  const hasPoint = !!value;
  useEffect(() => {
    if (!districtCode || hasPoint) return;
    let active = true;
    const fly = () => void districtBounds().then(all => {
      const box = all[districtCode];
      if (active && box && map.current) map.current.fitBounds([[box[0], box[1]], [box[2], box[3]]], { padding: 16, duration: 0 });
    });
    if (map.current) fly(); else { const timer = window.setInterval(() => { if (map.current) { window.clearInterval(timer); fly(); } }, 200); return () => { active = false; window.clearInterval(timer); }; }
    return () => { active = false; };
  }, [districtCode, hasPoint]);

  function locate() {
    if (!navigator.geolocation) { setNote('Perangkat ini tidak mendukung lokasi.'); return; }
    setLocating(true); setNote('');
    navigator.geolocation.getCurrentPosition(position => {
      setLocating(false);
      const point = { lat: round(position.coords.latitude), lng: round(position.coords.longitude) };
      onChange(point);
      map.current?.jumpTo({ center: [point.lng, point.lat], zoom: 15 });
    }, () => { setLocating(false); setNote('Lokasi tidak bisa diambil. Klik peta untuk menandai titik.'); }, { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 });
  }

  if (failed) return <p className="rounded-lg border p-3 text-sm text-muted-foreground">Peta tidak dapat dimuat. Titik perkiraan bisa ditambahkan nanti.</p>;
  return <div className="space-y-2">
    <div className="overflow-hidden rounded-lg border bg-[#04121A]"><div ref={container} className="h-64" aria-label="Peta untuk menandai titik perkiraan" />
      <p className="border-t px-2.5 py-1 text-[10px] text-muted-foreground"><Credit /></p></div>
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span className="min-w-0 flex-1">{value ? <>Titik: <span className="font-mono text-foreground">{formatPoint(value)}</span> (dibulatkan ±100 m)</> : 'Klik peta untuk menandai perkiraan lokasi kejadian. Titik bisa digeser.'}</span>
      <Button type="button" size="sm" variant="outline" onClick={locate} disabled={locating}><LocateFixed className="size-4" /> {locating ? 'Mencari…' : 'Lokasi saya'}</Button>
      {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}><Trash2 className="size-4" /> Hapus titik</Button>}
    </div>
    {note && <p className="text-xs text-warning">{note}</p>}
  </div>;
}
