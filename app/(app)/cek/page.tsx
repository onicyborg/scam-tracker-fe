import { Lightbulb } from 'lucide-react';
import { Checker } from '@/components/app/checker';
import { Page, PageHeader } from '@/components/app/shell';
import { GuideLinks } from '@/components/checker/guide-links';
import { indexed } from '@/lib/seo';

export const metadata = indexed({ path: '/cek', title: 'Cek Penipu: Rekening, E-Wallet, QRIS, dan Nomor HP',
  description: 'Cek rekening, e-wallet, QRIS, atau nomor HP tujuan sebelum transfer. Hasilnya dicocokkan dengan laporan penipuan dari komunitas, tanpa login.' });

const tips = [
  'Cek rekening, e-wallet, QRIS, atau nomor HP penerima sebelum mentransfer.',
  'Hasil “belum ada laporan” bukan jaminan aman. Pelaku sering berganti nomor.',
  'Pastikan nama pemilik rekening sesuai dengan penjual atau lembaga yang kamu tuju.',
  'Waspadai desakan waktu, harga terlalu murah, atau permintaan kode OTP.',
];

export default function CheckPage() {
  return (
    <Page>
      <PageHeader eyebrow="Cek sebelum bayar" title="Cek tujuan transaksi"
        description="Cocokkan nomor tujuan dengan laporan publik dan informasi yang dikumpulkan komunitas di canvas setiap laporan." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="st-card p-4 sm:p-6"><Checker /></section>
        <aside className="st-card h-fit p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Lightbulb className="size-5 text-warning" /> Sebelum transfer</h2>
          <ul className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
            {tips.map(tip => <li key={tip} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{tip}</li>)}
          </ul>
        </aside>
      </div>
      <GuideLinks title="Panduan per jenis tujuan" />
    </Page>
  );
}
