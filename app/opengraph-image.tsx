import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'ScamTracker: cek rekening, e-wallet, QRIS, dan nomor HP sebelum transfer';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Link preview card for WhatsApp, Telegram and other apps that read Open Graph. Rendered once at build time. */
export default async function OpenGraphImage() {
  const file = (name: string) => readFile(join(process.cwd(), name));
  const [logo, regular, bold] = await Promise.all([
    file('public/brandmark.png'),
    file('node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff'),
    file('node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff'),
  ]);
  const kinds = ['Rekening', 'E-wallet', 'QRIS', 'Nomor HP'];
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px',
      background: 'radial-gradient(circle at 85% 10%, #0E4E4A 0%, #08202A 38%, #050D13 75%)', color: '#F8FAFC', fontFamily: 'Plex' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <img src={`data:image/png;base64,${logo.toString('base64')}`} width={68} height={68} alt="" />
        <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: -0.5 }}>ScamTracker</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, display: 'flex', flexWrap: 'wrap' }}>
          <span>Cek dulu&nbsp;</span><span style={{ color: '#2DD4BF' }}>sebelum transfer.</span>
        </div>
        <div style={{ fontSize: 30, color: '#B6C4CF', lineHeight: 1.4, maxWidth: 900 }}>
          Cocokkan tujuan pembayaran dengan laporan korban dan jaringan informasi pelaku dari komunitas.
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 12 }}>
          {kinds.map(kind => <div key={kind} style={{ fontSize: 24, padding: '10px 20px', borderRadius: 999, border: '1.5px solid #1F4A4F', background: 'rgba(45,212,191,.08)', color: '#D1F3F1' }}>{kind}</div>)}
        </div>
        <div style={{ fontSize: 24, color: '#2DD4BF', fontWeight: 700 }}>Gratis · tanpa login</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: 'Plex', data: regular, weight: 400 }, { name: 'Plex', data: bold, weight: 700 }] },
  );
}
