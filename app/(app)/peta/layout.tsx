import type { ReactNode } from 'react';
import { indexed } from '@/lib/seo';

// The map page is a client component, so its metadata lives here.
export const metadata = indexed({ path: '/peta', title: 'Peta Laporan Penipuan',
  description: 'Lihat sebaran laporan penipuan per wilayah di Indonesia, dari informasi lokasi yang dikumpulkan komunitas ScamTracker.' });

export default function MapLayout({ children }: { children: ReactNode }) { return children; }
