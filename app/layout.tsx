import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import 'sileo/styles.css';
import { siteUrl } from '@/lib/seo';
import './globals.css';
import { AppToaster } from '@/components/app-toaster';
import { NavigationProgress } from '@/components/motion/navigation-progress';

const sans = localFont({ variable: '--plex-sans', src: [
  { path: '../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2', weight: '400' },
  { path: '../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2', weight: '500' },
  { path: '../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2', weight: '600' },
  { path: '../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2', weight: '700' },
] });
const mono = localFont({ variable: '--plex-mono', src: '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2', weight: '500' });

const description = 'Cek rekening, e-wallet, QRIS, dan nomor HP sebelum transfer. Laporan korban dan intelligence penipuan dari komunitas.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'ScamTracker', template: '%s · ScamTracker' },
  description,
  applicationName: 'ScamTracker',
  // Closed by default; pages that may appear in search results opt in with indexed() from lib/seo.
  robots: { index: false, follow: false },
  // Link previews in WhatsApp, Telegram and social apps. The image comes from app/opengraph-image.tsx.
  openGraph: { type: 'website', siteName: 'ScamTracker', locale: 'id_ID', title: 'ScamTracker · Cek dulu sebelum transfer', description, url: '/' },
  twitter: { card: 'summary_large_image', title: 'ScamTracker · Cek dulu sebelum transfer', description },
};

export const viewport: Viewport = { themeColor: '#050D13' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" className={`dark ${sans.variable} ${mono.variable}`}>
    <body><NavigationProgress />{children}<AppToaster /></body>
  </html>;
}
