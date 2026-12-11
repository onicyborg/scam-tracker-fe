import Image from 'next/image';
import Link from 'next/link';
import logo from '../public/brandmark.png';

export default function Home() {
  return (
    <main className="foundation-page">
      <header>
        <Image src={logo} alt="" width={36} height={36} priority />
        <span>ScamTracker</span>
        <nav aria-label="Akun" className="ml-auto flex gap-4 text-sm font-medium">
          <Link href="/masuk" className="text-primary underline-offset-4 hover:underline">Masuk</Link>
          <Link href="/daftar" className="text-primary underline-offset-4 hover:underline">Daftar</Link>
        </nav>
      </header>
      <section aria-labelledby="title">
        <h1 id="title">Cek sebelum bertransaksi.</h1>
        <p>ScamTracker sedang disiapkan untuk pengecekan rekening, dompet digital, dan QRIS.</p>
      </section>
    </main>
  );
}
