import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowDown, ArrowRight, ChevronDown, CircleHelp, FileText, ScanLine, ShieldCheck, UserRound } from 'lucide-react';
import { BrandLink } from '@/components/brand-link';
import { CheckForm } from '@/components/checker/check-form';
import { ExplodedReport } from '@/components/marketing/exploded-report';
import { LandingDisclosure } from '@/components/marketing/landing-disclosure';
import { LandingScroll } from '@/components/marketing/landing-scroll';
import { Roadmap } from '@/components/marketing/roadmap';
import { hasActiveSession } from '@/lib/account-session';
import paymentPhoto from '@/public/cek-sebelum-bayar.webp';
import 'lenis/dist/lenis.css';
import './landing.css';

const practices = [
  { icon: ScanLine, title: 'Periksa tujuan transaksi', text: 'Pastikan nama penerima dan tujuan pembayaran cocok sebelum kamu mengirim uang.' },
  { icon: FileText, title: 'Simpan bukti jika ada masalah', text: 'Simpan bukti transfer dan percakapan yang relevan. Catat waktu kejadian agar kronologinya mudah ditelusuri.' },
  { icon: ShieldCheck, title: 'Lindungi data pribadi', text: 'Samarkan informasi sensitif yang tidak relevan sebelum membagikan bukti. Simpan PIN dan OTP untuk dirimu sendiri.' },
];

const questions = [
  { question: 'Apa arti belum ada laporan?', answer: 'Artinya belum ada laporan yang dipublikasikan untuk tujuan yang dicek. Tetap cocokkan nama penerima dan pastikan detail pembayaran lewat kontak yang kamu percaya.' },
  { question: 'Apa yang perlu saya lakukan jika sudah terlanjur transfer?', answer: 'Segera hubungi bank atau penyedia pembayaran melalui kanal resminya. Simpan bukti transfer, percakapan, dan waktu kejadian untuk membantu penanganan.' },
  { question: 'Apakah saya perlu membuat akun untuk mengecek?', answer: 'Pengecekan rekening, dompet digital, dan QRIS dapat digunakan tanpa akun. Jangan masukkan PIN, OTP, atau kata sandi.' },
  { question: 'Informasi apa yang akan terlihat oleh publik?', answer: 'Hasil pengecekan dirancang untuk menampilkan ringkasan yang sudah ditinjau dan detail transaksi yang disamarkan. Draft, kontak pelapor, dan bukti asli hanya dapat diakses sesuai izin.' },
];

const reportSteps = [
  { title: 'Bukti', description: 'Lampirkan bukti yang relevan, seperti bukti transfer atau bagian percakapan yang terkait kejadian.' },
  { title: 'Kronologi', description: 'Jelaskan apa yang terjadi, kapan, dan bagaimana kamu mengetahui kejadian tersebut.' },
  { title: 'Tinjauan moderator', description: 'Moderator menilai kelengkapan bukti dan bisa meminta penjelasan atau tambahan sebelum mengambil keputusan.' },
  { title: 'Status publikasi', description: 'Ringkasan yang disetujui dapat muncul di hasil pengecekan setelah informasi sensitif disamarkan.' },
];

async function LandingAccountNav() {
  const signedIn = await hasActiveSession();

  return (
    <nav className="landing-account" aria-label="Akun">
      {signedIn ? (
        <Link href="/dashboard" className="landing-button nav-cta">
          <UserRound size={16} aria-hidden="true" /> Akun saya
        </Link>
      ) : (
        <>
          <Link href="/masuk">Masuk</Link>
          <Link href="/daftar" className="landing-button nav-cta">Daftar</Link>
        </>
      )}
    </nav>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  const { jenis } = await searchParams;
  const initialType = jenis === 'qris' || jenis === 'wallet' ? jenis : 'bank';
  return (
    <div className="landing-page">
      <LandingScroll />
      <a className="skip-content" href="#konten">Lewati ke konten</a>
      <header className="landing-header landing-dark">
        <div className="landing-container landing-navbar">
          <BrandLink />
          <nav className="landing-menu" aria-label="Navigasi utama">
            <a href="#fitur">Fitur</a>
            <a href="#alur-laporan">Alur laporan</a>
            <a href="#panduan">Panduan</a>
            <a href="#bantuan">Bantuan</a>
          </nav>
          <Suspense fallback={<span className="landing-account" aria-hidden="true" />}>
            <LandingAccountNav />
          </Suspense>
        </div>
      </header>
      <main id="konten" tabIndex={-1}>
        <div className="landing-dark">
          <section className="landing-container landing-hero" aria-labelledby="hero-title">
            <div className="hero-copy">
              <h1 id="hero-title">Cek sebelum <span>kirim uang.</span></h1>
              <p>Kenali tujuan pembayaran sebelum transfer. ScamTracker membantu kamu memahami riwayat laporan terkait rekening, dompet digital, dan QRIS.</p>
              <div className="hero-actions">
                <a className="landing-button" href="#pratinjau">Cek sekarang <ArrowRight size={18} aria-hidden="true" /></a>
                <a className="hero-guide" href="#panduan">Panduan transaksi <ArrowDown size={16} aria-hidden="true" /></a>
              </div>
            </div>
            <CheckForm key={initialType} initialType={initialType} />
          </section>
          <div className="landing-container hero-foot">
            <CircleHelp size={17} aria-hidden="true" />
            <p>Gunakan riwayat laporan sebagai salah satu pertimbangan sebelum membayar.</p>
          </div>
        </div>
        <Roadmap />
        <section id="alur-laporan" className="landing-dark report-section" aria-labelledby="report-title">
          <div className="landing-container report-layout">
            <div className="report-content">
              <h2 id="report-title">Dari bukti ke laporan publik</h2>
              <p>Ini alur yang direncanakan untuk laporan ScamTracker, dari catatan awal hingga keputusan publikasi.</p>
              <ol className="report-steps">
                {reportSteps.map(({ title, description }) => (
                  <li key={title}>
                    <div><h3>{title}</h3><p>{description}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <ExplodedReport />
          </div>
        </section>
        <section className="landing-container landing-guide" id="panduan" aria-labelledby="guide-title">
          <div className="guide-image">
            <Image src={paymentPhoto} alt="Ilustrasi suasana pembayaran dengan ponsel di kedai" sizes="(max-width: 760px) 94vw, 48vw" />
          </div>
          <div className="guide-content">
            <h2 id="guide-title">Ambil jeda sebelum bayar.</h2>
            <ul>
              {practices.map(({ icon: Icon, title, text }) => (
                <li key={title}><Icon size={22} aria-hidden="true" /><div><h3>{title}</h3><p>{text}</p></div></li>
              ))}
            </ul>
          </div>
        </section>
        <section className="landing-help" id="bantuan" aria-labelledby="help-title">
          <div className="landing-container help-layout">
            <h2 id="help-title">Pertanyaan umum</h2>
            <div className="faq-list">
              {questions.map(({ question, answer }) => (
                <LandingDisclosure key={question}>
                  <summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </LandingDisclosure>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container footer-layout">
          <BrandLink />
          <nav aria-label="Tautan bagian bawah">
            <a href="#fitur">Rencana fitur</a>
            <a href="#panduan">Panduan transaksi</a>
            <Link href="/forum">Forum komunitas</Link>
            <Link href="/peta">Peta kejadian</Link>
            <Link href="/akun/keamanan">Keamanan akun</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
