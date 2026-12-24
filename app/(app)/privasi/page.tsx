import { Page, PageHeader } from '@/components/app/shell';
import { indexed } from '@/lib/seo';

export const metadata = indexed({ path: '/privasi', title: 'Kebijakan Privasi',
  description: 'Data apa yang disimpan ScamTracker, siapa yang dapat melihatnya, dan kapan identitas pelapor dapat dibuka.' });

export default function PrivacyPage() {
  return (
    <Page>
      <PageHeader eyebrow="Versi 2026-12-20" title="Kebijakan Privasi" description="Data apa yang kami simpan, siapa yang dapat melihatnya, dan kapan dapat dibuka." />
      <article className="st-card st-prose max-w-3xl p-6">
        <h2>Data privat (tidak pernah tampil ke publik)</h2>
        <ul><li>Email dan nomor WhatsApp, disimpan terenkripsi.</li><li>Nama lengkap, tanggal lahir, gender, dan data diri opsional, disimpan terenkripsi di brankas identitas terpisah.</li><li>Kata sandi disimpan dalam bentuk hash, bukan teks asli.</li></ul>
        <h2>Data publik</h2>
        <ul><li>Persona: alias dan pola avatar yang kamu pilih.</li><li>Laporan, informasi di canvas, pesan diskusi, dan bukti yang kamu unggah.</li><li>Untuk tamu, sebagian nomor di laporan disamarkan. Pengguna yang masuk dapat melihat nomor lengkap agar bisa mencocokkan.</li></ul>
        <h2>Berkas</h2>
        <p>Setiap berkas diperiksa antivirus. Foto diproses ulang sehingga metadata seperti lokasi GPS dan merek perangkat terhapus.</p>
        <h2>Siapa yang dapat membuka identitas</h2>
        <p>Hanya Super Admin dengan autentikasi dua faktor, setelah memasukkan ulang kata sandi dan kode, serta mencatat tujuan akses (misalnya permintaan aparat atau kasus pencemaran nama baik). Setiap akses tercatat di log audit.</p>
        <h2>Pengecekan tujuan</h2>
        <p>Nomor yang kamu cek tidak disimpan. Kami hanya mencatat jumlah permintaan secara anonim untuk mencegah penyalahgunaan.</p>
        <h2>Hak kamu</h2>
        <p>Kamu dapat mengubah persona, data diri, email, dan nomor WhatsApp kapan saja dari halaman Akun, serta menarik laporan milikmu dari publik.</p>
      </article>
    </Page>
  );
}
