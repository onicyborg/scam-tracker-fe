import Link from 'next/link';
import { LandingNav } from '@/components/motion/landing-nav';
import { ArrowRight, BadgeCheck, GitBranch, Sparkles, Users, VenetianMask } from 'lucide-react';
import { BellIcon, ChatIcon, FileDownIcon, MapIcon, MaskIcon, NetworkIcon, ScanIcon, ShieldCheckIcon } from '@/components/motion/animated-icons';
import { BrandLink } from '@/components/brand-link';
import { Checker } from '@/components/app/checker';
import { BeforeAfter } from '@/components/marketing/before-after';
import { LiveStats } from '@/components/marketing/count-up';
import { ExplodedReport } from '@/components/marketing/exploded-report';
import { IntelDemo } from '@/components/marketing/intel-demo';
import { MorphText } from '@/components/marketing/morph-text';
import { PersonaMorph } from '@/components/marketing/persona-morph';
import { LandingMotion } from '@/components/marketing/landing-motion';
import { Reveal, SpotlightGroup } from '@/components/marketing/reveal';
import { checkGuides, guidePath } from '@/lib/check-guides';
import { indexed, siteUrl } from '@/lib/seo';
import { getMe } from '@/lib/session';
import '@/app/(app)/app.css';
import './landing.css';

const description = 'Cek rekening, e-wallet, QRIS, dan nomor HP sebelum transfer. Cocokkan dengan laporan korban penipuan dari komunitas, gratis dan tanpa login.';
export const metadata = indexed({ path: '/', absolute: true, title: 'ScamTracker: Cek Rekening, Nomor HP, dan QRIS Penipu', description });

const structuredData = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', '@id': siteUrl + '/#website', url: siteUrl, name: 'ScamTracker', description, inLanguage: 'id-ID', publisher: { '@id': siteUrl + '/#organization' } },
  { '@type': 'Organization', '@id': siteUrl + '/#organization', name: 'ScamTracker', url: siteUrl, logo: siteUrl + '/brandmark.png' },
] };

const providers = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'Danamon', 'BTN', 'SeaBank', 'Jago', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja', 'QRIS', 'WhatsApp'];
const features = [
  { icon: ScanIcon, title: 'Cek tujuan tanpa login', text: 'Rekening, e-wallet, QRIS, dan nomor HP dicocokkan dengan laporan dan seluruh informasi di canvas.', wide: true },
  { icon: NetworkIcon, title: 'Intelligence scammer', text: 'Satu laporan jadi peta petunjuk. Komunitas menyambungkan rekening penampung, akun lain, dan lokasi pelaku.', wide: true, flagship: true },
  { icon: ChatIcon, title: 'Diskusi per laporan', text: 'Korban lain berbagi pengalaman serupa. Pesan bisa langsung dijadikan informasi di canvas.' },
  { icon: MaskIcon, title: 'Persona anti-doxing', text: 'Kamu tampil dengan alias dan avatar samaran. Data diri disimpan terenkripsi.' },
  { icon: FileDownIcon, title: 'Ekspor PDF', text: 'Rangkuman laporan, canvas, dan sidik jari bukti untuk dibawa ke pihak berwajib.' },
  { icon: MapIcon, title: 'Peta otomatis', text: 'Titik peta muncul dari informasi lokasi di setiap laporan. Tidak perlu input manual.' },
  { icon: BellIcon, title: 'Notifikasi', text: 'Tahu saat ada balasan, usulan informasi, atau keputusan moderator.' },
  { icon: ShieldCheckIcon, title: 'Akuntabel', text: 'Pelapor terverifikasi email, WhatsApp, dan data diri. Sanggahan terbuka bagi pihak yang disebut.' },
];
const faqs = [
  ['Apakah hasil “belum ada laporan” berarti aman?', 'Tidak. Artinya belum ada laporan publik yang cocok. Pelaku sering berganti nomor, jadi tetap pastikan identitas penerima sebelum transfer.'],
  ['Kenapa laporan langsung tayang tanpa ditinjau dulu?', 'Kecepatan penting agar orang lain tidak jadi korban berikutnya. Sebagai gantinya pelapor wajib terverifikasi penuh, menyetujui syarat dan privasi, dan setiap konten bisa dilaporkan atau disanggah lalu ditinjau moderator.'],
  ['Apa itu “informasi” di canvas?', 'Satu kepingan petunjuk tentang pelaku, misalnya nomor rekening, nomor WhatsApp, akun media sosial, atau lokasi. Setiap informasi terhubung ke informasi lain sehingga terbentuk peta jaringan pelaku.'],
  ['Siapa yang bisa menambah informasi?', 'Pengguna terverifikasi penuh. Informasi dari pelapor langsung disetujui, sedangkan dari orang lain tampil sebagai “Usulan” sampai disetujui pelapor atau moderator.'],
  ['Apakah identitasku aman?', 'Publik hanya melihat persona samaranmu. Identitas asli hanya bisa dibuka Super Admin untuk proses hukum dan setiap aksesnya tercatat.'],
];

export default async function Landing() {
  const me = await getMe();
  const signedIn = !!me;
  return (
    <div className="st-landing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <LandingMotion />
      <header className="st-nav">
        <div className="st-wrap st-nav-inner">
          <BrandLink />
          <LandingNav />
          <div className="st-nav-cta">
            {signedIn ? <Link className="st-btn st-btn-primary" href="/beranda">Buka aplikasi <ArrowRight className="size-4" /></Link> : <>
              <Link className="st-btn st-btn-ghost" href="/masuk">Masuk</Link>
              <Link className="st-btn st-btn-primary" href="/daftar">Daftar</Link>
            </>}
          </div>
        </div>
      </header>

      <main>
        <section className="st-hero" id="cek">
          <div className="st-hero-bg" aria-hidden="true"><i className="st-blob b1" /><i className="st-blob b2" /><i className="st-blob b3" /><i className="st-grid" /></div>
          <div className="st-wrap st-hero-inner">
            <div className="st-hero-copy">
              <p className="st-eyebrow"><Sparkles className="size-4" /> Platform intelijen penipuan dari komunitas</p>
              <h1>Cek <MorphText className="st-morph-wrap" words={['rekening', 'e-wallet', 'QRIS', 'nomor HP']} /><br />sebelum kamu transfer.</h1>
              <p className="st-lead">ScamTracker mencocokkan tujuan pembayaran dengan laporan korban dan jaringan informasi pelaku yang disusun bersama. Gratis, cepat, dan tanpa login.</p>
              <ul className="st-hero-points">
                <li><BadgeCheck className="size-4" /> Pelapor terverifikasi</li>
                <li><GitBranch className="size-4" /> Cocok hingga informasi turunan</li>
                <li><VenetianMask className="size-4" /> Identitas pelapor terlindungi</li>
              </ul>
              <div className="st-floating" aria-hidden="true">
                <span style={{ ['--x' as string]: '6%', ['--y' as string]: '8%', ['--d' as string]: '0s' }}>BCA •••• 4417 · 3 laporan</span>
                <span style={{ ['--x' as string]: '54%', ['--y' as string]: '-6%', ['--d' as string]: '-2s' }}>QRIS NMID ••• 2210</span>
                <span style={{ ['--x' as string]: '30%', ['--y' as string]: '26%', ['--d' as string]: '-4s' }}>+62 812 •••• 019 · usulan</span>
              </div>
            </div>
            <div className="st-hero-card">
              <div className="st-hero-card-head"><span className="st-live-dot" /> Cek tujuan transaksi</div>
              <Checker compact />
            </div>
          </div>
          <div className="st-wrap"><LiveStats /></div>
        </section>

        <div className="st-marquee" aria-label="Penyedia yang bisa dicek">
          <div className="st-marquee-track">{[...providers, ...providers].map((name, i) => <span key={i} aria-hidden={i >= providers.length}>{name}</span>)}</div>
        </div>

        <section className="st-section" id="fitur">
          <div className="st-wrap">
            <Reveal className="st-heading"><p className="st-kicker">Fitur</p><h2>Semua yang kamu butuhkan untuk tidak jadi korban berikutnya.</h2>
              <p>Dari pengecekan sebelum bayar sampai dokumen untuk aparat, dalam satu alur yang sederhana.</p></Reveal>
            <SpotlightGroup className="st-bento">
              {features.map((f, i) => <Reveal key={f.title} as="article" delay={i * 60} variant="pop" className={'st-feature' + (f.wide ? ' is-wide' : '') + (f.flagship ? ' is-flagship' : '')}>
                <div data-spotlight data-icon-trigger className="st-feature-inner">
                  <span className="st-feature-icon"><f.icon className="size-5" /></span>
                  {f.flagship && <span className="st-badge">Unggulan</span>}
                  <h3>{f.title}</h3><p>{f.text}</p>
                </div>
              </Reveal>)}
            </SpotlightGroup>
          </div>
        </section>

        <svg className="st-wave" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 C 240 90, 480 -10, 720 40 S 1200 90, 1440 40 V80 H0 Z" /></svg>

        <section className="st-section st-section-alt" id="intelligence">
          <div className="st-wrap st-split">
            <Reveal className="st-heading st-left" variant="left">
              <p className="st-kicker">Fitur unggulan · Intelligence scammer</p>
              <h2>Satu laporan, satu peta jaringan pelaku.</h2>
              <p>Setiap laporan punya <strong>canvas</strong>. Isinya kepingan <strong>informasi</strong> yang saling terhubung: rekening penerima, e-wallet tempat dana dipindah, nomor WhatsApp, akun media sosial, sampai lokasi.</p>
              <ul className="st-checklist">
                <li><b>Informasi</b> satu petunjuk tentang pelaku, misalnya satu nomor rekening.</li>
                <li><b>Hubungan</b> setiap informasi wajib tersambung ke informasi lain, lengkap dengan keterangannya.</li>
                <li><b>Usulan</b> tambahan dari pengguna lain bergaris putus-putus sampai disetujui pelapor.</li>
              </ul>
              <p className="st-note">Semua nomor di canvas ikut dicocokkan oleh fitur Cek tujuan. Satu laporan bisa melindungi banyak orang.</p>
            </Reveal>
            <Reveal delay={120} variant="right"><IntelDemo /></Reveal>
          </div>
        </section>

        <section className="st-section" id="cara-kerja">
          <div className="st-wrap">
            <Reveal className="st-heading"><p className="st-kicker">Anatomi laporan</p><h2>Apa saja isi satu laporan?</h2>
              <p>Gulir untuk membongkar lapisannya. Setiap lapis menjaga laporan tetap akurat dan bisa dipertanggungjawabkan.</p></Reveal>
            <ExplodedReport />
            <ol className="st-steps">
              {[['Cek', 'Masukkan rekening, e-wallet, QRIS, atau nomor HP. Lihat laporan yang cocok beserta diskusinya.'],
                ['Laporkan', 'Pernah tertipu? Ceritakan kronologi, tujuan pembayaran, dan bukti. Laporan langsung tayang.'],
                ['Hubungkan', 'Komunitas menambah informasi di canvas dan berdiskusi. Ekspor PDF saat siap melapor ke aparat.']].map(([title, text], i) =>
                <Reveal as="li" key={title} delay={i * 90} variant="zoom"><span>{String(i + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{text}</p></Reveal>)}
            </ol>
          </div>
        </section>

        <section className="st-section st-section-alt">
          <div className="st-wrap st-split">
            <Reveal className="st-heading st-left" variant="left"><p className="st-kicker">Kenapa harus cek?</p><h2>Lima detik sebelum transfer bisa menyelamatkan tabunganmu.</h2>
              <p>Geser pembatas untuk membandingkan. Data di samping hanyalah contoh.</p></Reveal>
            <Reveal delay={120} variant="wipe">
              <BeforeAfter label="Bandingkan transfer tanpa dan dengan pengecekan" before={
                <div className="st-ba-panel is-before"><span className="st-ba-label">Tanpa pengecekan</span>
                  <p className="st-ba-amount">Rp 3.500.000</p><p>Transfer ke BCA •••• 4417</p><p className="st-ba-status">Terkirim. Penjual tidak bisa dihubungi.</p></div>
              } after={
                <div className="st-ba-panel is-after"><span className="st-ba-label">Dengan ScamTracker</span>
                  <p className="st-ba-amount">3 laporan cocok</p><p>BCA •••• 4417 · terhubung ke 2 e-wallet</p><p className="st-ba-status">Transfer dibatalkan. Uang tetap aman di tanganmu.</p></div>
              } />
              <p className="st-sample">Contoh data</p>
            </Reveal>
          </div>
        </section>

        <section className="st-section" id="privasi">
          <div className="st-wrap st-split st-split-rev">
            <Reveal delay={100} variant="left"><PersonaMorph /></Reveal>
            <Reveal className="st-heading st-left" variant="right"><p className="st-kicker">Privasi</p><h2>Berani melapor tanpa takut di-doxing.</h2>
              <p>Kamu berinteraksi dengan persona samaran yang bisa diubah kapan saja. Email, WhatsApp, dan data diri tersimpan terenkripsi di brankas terpisah.</p>
              <ul className="st-checklist">
                <li><b>Terverifikasi</b> email, WhatsApp, nama, tanggal lahir, dan gender wajib untuk melapor.</li>
                <li><b>Tersembunyi</b> publik hanya melihat alias dan avatar.</li>
                <li><b>Bertanggung jawab</b> identitas hanya dibuka untuk proses hukum seperti pencemaran nama baik, dan aksesnya tercatat.</li>
              </ul>
            </Reveal>
          </div>
        </section>

        <section className="st-section st-section-alt" id="faq">
          <div className="st-wrap st-faq">
            <Reveal className="st-heading"><p className="st-kicker">FAQ</p><h2>Pertanyaan yang sering muncul</h2></Reveal>
            <Reveal delay={80}>{faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</Reveal>
          </div>
        </section>

        <section className="st-cta">
          <div className="st-hero-bg" aria-hidden="true"><i className="st-blob b1" /><i className="st-blob b2" /></div>
          <Reveal className="st-wrap st-cta-inner" variant="zoom">
            <Users className="size-10 text-primary" aria-hidden="true" />
            <h2>Satu laporanmu bisa mencegah korban berikutnya.</h2>
            <p>Gabung dengan komunitas yang saling menjaga. Gratis selamanya untuk pengecekan.</p>
            <div className="st-cta-actions">
              <Link className="st-btn st-btn-primary st-btn-lg" href={signedIn ? '/lapor' : '/daftar'}>{signedIn ? 'Buat laporan' : 'Buat akun gratis'} <ArrowRight className="size-4" /></Link>
              <Link className="st-btn st-btn-ghost st-btn-lg" href="/laporan">Jelajahi laporan</Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="st-footer">
        <div className="st-wrap st-footer-inner">
          <div><BrandLink /><p>ScamTracker adalah platform komunitas, bukan bank, aparat, atau pengadilan. Isi laporan berasal dari pengguna.</p></div>
          <nav aria-label="Tautan kaki">
            <Link href="/cek">Cek tujuan</Link>{checkGuides.map(guide => <Link key={guide.slug} href={guidePath(guide)}>Cek {guide.label}</Link>)}<Link href="/laporan">Laporan</Link><Link href="/peta">Peta</Link><Link href="/syarat">Syarat</Link><Link href="/privasi">Privasi</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
