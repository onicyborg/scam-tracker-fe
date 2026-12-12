'use client';

import { useEffect, useRef, useState } from 'react';

type Ring = number[][];
type Polygon = Ring[];
type Boundary = { properties: { code: string }; geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] } };
type BoundaryData = { features: Boundary[] };
type Point = { longitude: number; latitude: number };
let boundaries: Promise<BoundaryData> | undefined;
function loadBoundaries() {
  boundaries ??= fetch('/maps/indonesia-districts.geojson').then(response => {
    if (!response.ok) throw new Error('Boundary dataset unavailable');
    return response.json() as Promise<BoundaryData>;
  }).catch((error: unknown) => {
    boundaries = undefined;
    throw error;
  });
  return boundaries;
}

export const mapColors = { inactive: '#e2ebe9', low: '#a7dcd5', medium: '#49a69a', high: '#0f615b' };

export function DistrictCanvas({ regions, points, selected, onPick, compact }: {
  regions: { code: string; count: number }[]; points: Point[]; selected?: string; onPick?(point: Point): void; compact?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<BoundaryData>();
  const [failed, setFailed] = useState(false);

  const unproject = useRef<(x: number, y: number) => Point>(() => ({ latitude: 0, longitude: 0 }));

  useEffect(() => {
    let live = true;
    void loadBoundaries().then(data => { if (live) setData(data); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!data || !element || !context) return;
    const counts = new Map(regions.map(region => [region.code, region.count]));
    const paint = () => {
      const bounds = { width: element.clientWidth, height: element.clientHeight };
      if (!bounds.width || !bounds.height) return;
      const resolution = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(bounds.width * resolution);
      element.height = Math.round(bounds.height * resolution);
      context.setTransform(resolution, 0, 0, resolution, 0, 0);
      context.fillStyle = '#f3f7f8';
      context.fillRect(0, 0, bounds.width, bounds.height);

      const world = !!compact && points.some(({longitude, latitude}) => longitude < 94 || longitude > 142 || latitude < -11.5 || latitude > 7.5);
      const [west, north, width, height] = world ? [-180, 90, 360, 180] : [94, 7.5, 48, 19];
      const scale = Math.max(0.1, Math.min((bounds.width - 28) / width, (bounds.height - 28) / height));
      const originX = (bounds.width - width * scale) / 2;
      const originY = (bounds.height - height * scale) / 2;
      const project = (lng: number, lat: number) => [originX + (lng - west) * scale, originY + (north - lat) * scale] as const;
      unproject.current = (x, y) => ({
        longitude: Math.max(-180, Math.min(180, west + (x - originX) / scale)),
        latitude: Math.max(-90, Math.min(90, north - (y - originY) / scale)),
      });
      const outline = (boundary: Boundary) => {
        const polygons = boundary.geometry.type === 'Polygon' ? [boundary.geometry.coordinates] : boundary.geometry.coordinates;
        context.beginPath();
        for (const polygon of polygons) {
          for (const ring of polygon) {
            ring.forEach(([lng, lat], index) => {
              const [x, y] = project(lng, lat);
              if (index) context.lineTo(x, y);
              else context.moveTo(x, y);
            });
            context.closePath();
          }
        }
      };
      for (const boundary of data.features) {
        const count = counts.get(boundary.properties.code) ?? 0;
        context.fillStyle = count > 9 ? mapColors.high : count > 3 ? mapColors.medium : count > 0 ? mapColors.low : mapColors.inactive;
        context.strokeStyle = '#8aa7a5';
        context.lineWidth = 0.5;
        outline(boundary);
        context.fill('evenodd');
        context.stroke();
      }
      const highlighted = data.features.find(boundary => boundary.properties.code === selected);
      if (highlighted) {
        outline(highlighted);
        context.strokeStyle = '#0e4948';
        context.lineWidth = 2;
        context.stroke();
      }
      for (const point of points) {
        const [x, y] = project(point.longitude, point.latitude);
        context.beginPath();
        context.arc(x, y, 4, 0, 2 * Math.PI);
        context.fillStyle = '#0f615b';
        context.fill();
        context.strokeStyle = '#fff';
        context.lineWidth = 1.5;
        context.stroke();
      }
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(element);
    return () => observer.disconnect();
  }, [compact, data, points, regions, selected]);

  if (failed) return <p role="status" className="p-5 text-sm text-muted-foreground">Data batas wilayah belum bisa dimuat. Daftar wilayah atau lokasi tetap tersedia.</p>;
  return <canvas ref={canvas} className={'block w-full bg-muted/50 ' + (onPick ? 'h-44' : compact ? 'h-24' : 'h-64 sm:h-96') + (onPick ? ' cursor-crosshair' : '')} role="img"
    onClick={onPick && data ? event => {
      const bounds = event.currentTarget.getBoundingClientRect();
      onPick(unproject.current(
        (event.clientX - bounds.left) * event.currentTarget.clientWidth / bounds.width,
        (event.clientY - bounds.top) * event.currentTarget.clientHeight / bounds.height,
      ));
    } : undefined}
    aria-label={data ? 'Peta batas kabupaten dan kota Indonesia, tampilan 2D' : 'Memuat peta batas wilayah'} />;
}
