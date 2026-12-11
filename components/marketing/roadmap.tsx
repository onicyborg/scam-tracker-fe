import { ChevronDown, ClipboardList, FileDown, Fingerprint, MapPin, MessageCircle, Network, Search } from 'lucide-react';
import { LandingDisclosure } from './landing-disclosure';

const features = [
  {
    icon: Search,
    title: 'Pengecekan publik',
    summary: 'Rekening bank, dompet digital, dan QRIS.',
    text: 'Siapa saja dapat mengecek tanpa akun. Pilih bank atau penyedia, atau pindai QRIS dari kamera maupun gambar. Jika ada kecocokan, hasil menampilkan ringkasan yang sudah diizinkan untuk publikasi dan informasi sanggahan yang relevan.',
  },
  {
    icon: ClipboardList,
    title: 'Laporan dan pelacakan status',
    summary: 'Draft privat, bukti, dan pembaruan dari moderator.',
    text: 'Simpan draft begitu ada informasi awal. Setelah kontak terverifikasi, lengkapi kronologi dan lampirkan bukti relevan. Pantau status tinjauan, tanggapi permintaan informasi tambahan, dan perbarui laporan bila diperlukan.',
  },
  {
    icon: Fingerprint,
    title: 'Moderasi dan hak sanggah',
    summary: 'Tinjauan bukti sebelum publikasi dan jalur koreksi.',
    text: 'Moderator menilai bukti dan menyamarkan data pribadi sebelum informasi tertentu dapat tampil publik. Pihak terkait dapat mengajukan sanggahan dengan penjelasan atau bukti tambahan, termasuk tanpa akun.',
  },
  {
    icon: Network,
    title: 'Ruang kerja investigasi',
    summary: 'Canvas relasi dan kronologi untuk anggota yang berizin.',
    text: 'Susun hubungan antara laporan, bukti, dan kejadian. Tambahkan sumber serta penanda tanggal perkiraan pada kronologi, dan bedakan dugaan awal dari informasi yang sudah ditinjau.',
  },
  {
    icon: MessageCircle,
    title: 'Forum komunitas',
    summary: 'Diskusi umum dan ruang diskusi privat per kasus.',
    text: 'Bahas pola penipuan atau cara memeriksa informasi di forum umum. Diskusi terkait kasus hanya dapat dibuka anggota yang berizin. Kiriman yang terindikasi memuat tuduhan baru atau data sensitif ditinjau sebelum tayang.',
  },
  {
    icon: MapPin,
    title: 'Peta kejadian',
    summary: 'Ringkasan per kabupaten atau kota dan filter waktu.',
    text: 'Lihat agregat kejadian yang memenuhi syarat publikasi. Peta publik memakai wilayah umum, sementara alamat dan koordinat sensitif tetap privat.',
  },
  {
    icon: FileDown,
    title: 'Ekspor dokumentasi kasus',
    summary: 'Kronologi dan sumber dalam PDF atau data terstruktur.',
    text: 'Anggota yang berizin dapat mengekspor snapshot kasus yang mencakup kronologi, relasi, dan sumber bukti. Detail sensitif disamarkan secara default.',
  },
];

export function Roadmap() {
  return (
    <section className="landing-container feature-section" id="fitur" aria-labelledby="feature-title">
      <div className="feature-heading">
        <h2 id="feature-title">Fitur yang sedang disiapkan</h2>
        <p>ScamTracker akan dibuka bertahap, mulai dari pengecekan publik dan pelaporan hingga ruang kerja investigasi dan fitur komunitas.</p>
      </div>
      <div className="feature-list">
        {features.map(({ title, summary, text, icon: Icon }) => (
          <LandingDisclosure key={title} group="feature-roadmap">
            <summary>
              <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
              <span className="feature-label"><strong>{title}</strong><span>{summary}</span></span>
              <ChevronDown className="feature-chevron" size={19} aria-hidden="true" />
            </summary>
            <p className="feature-description">{text}</p>
          </LandingDisclosure>
        ))}
      </div>
    </section>
  );
}
