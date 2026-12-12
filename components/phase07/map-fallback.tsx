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

export function DistrictCanvas({ regions, points, selected }: {
  regions: { code: string; count: number }[]; points: Point[]; selected?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<BoundaryData>();
  const [failed, setFailed] = useState(false);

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
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const resolution = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(bounds.width * resolution);
      element.height = Math.round(bounds.height * resolution);
      context.setTransform(resolution, 0, 0, resolution, 0, 0);
      context.fillStyle = '#f3f7f8';
      context.fillRect(0, 0, bounds.width, bounds.height);

      const scale = Math.max(0.1, Math.min((bounds.width - 28) / 48, (bounds.height - 28) / 19));
      const originX = (bounds.width - 48 * scale) / 2;
      const originY = (bounds.height - 19 * scale) / 2;
      const project = (lng: number, lat: number) => [originX + (lng - 94) * scale, originY + (7.5 - lat) * scale] as const;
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
  }, [data, points, regions, selected]);

  if (failed) return <p role="status" className="p-5 text-sm text-muted-foreground">Data batas wilayah belum bisa dimuat. Daftar wilayah atau lokasi tetap tersedia.</p>;
  return <canvas ref={canvas} className="block h-64 w-full bg-muted/50 sm:h-96" role="img"
    aria-label={data ? 'Peta batas kabupaten dan kota Indonesia, tampilan 2D' : 'Memuat peta batas wilayah'} />;
}
