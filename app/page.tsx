import Image from 'next/image';
import logo from '../public/brandmark.png';

export default function Home() {
  return (
    <main className="foundation-page">
      <header>
        <Image src={logo} alt="" width={36} height={36} priority />
        <span>ScamTracker</span>
      </header>
      <section aria-labelledby="title">
        <h1 id="title">Cek sebelum bertransaksi.</h1>
        <p>ScamTracker sedang disiapkan untuk pengecekan rekening, dompet digital, dan QRIS.</p>
      </section>
    </main>
  );
}
