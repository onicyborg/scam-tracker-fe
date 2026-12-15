import type { Metadata } from 'next';
import localFont from 'next/font/local';
import 'sileo/styles.css';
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

export const metadata: Metadata = {
  title: 'ScamTracker',
  description: 'Cek rekening, e-wallet, QRIS, dan nomor HP sebelum transfer. Laporan korban dan intelligence penipuan dari komunitas.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" className={`dark ${sans.variable} ${mono.variable}`}>
    <body><NavigationProgress />{children}<AppToaster /></body>
  </html>;
}
