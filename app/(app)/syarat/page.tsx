import { Page, PageHeader } from '@/components/app/shell';

export const metadata = { title: 'Syarat & Ketentuan · ScamTracker' };

export default function TermsPage() {
  return (
    <Page>
      <PageHeader eyebrow="Versi 2026-12-15" title="Syarat & Ketentuan" description="Ringkasan aturan memakai ScamTracker. Dengan membuat akun atau laporan, kamu menyetujui ketentuan ini." />
      <article className="st-card st-prose max-w-3xl p-6">
        <h2>1. Tentang ScamTracker</h2>
        <p>ScamTracker adalah platform komunitas untuk berbagi laporan penipuan digital dan mengecek tujuan transaksi. ScamTracker bukan bank, penegak hukum, atau pengadilan. Hasil pengecekan dan isi laporan bukan putusan dan bukan jaminan keamanan transaksi.</p>
        <h2>2. Akun dan verifikasi</h2>
        <ul><li>Kamu wajib memberikan email, nomor WhatsApp, dan data diri yang benar.</li><li>Kamu tampil ke publik dengan persona (alias dan avatar). Jangan memakai alias yang meniru orang lain atau lembaga.</li><li>Satu orang sebaiknya memiliki satu akun.</li></ul>
        <h2>3. Laporan dan informasi</h2>
        <ul><li>Laporan langsung tayang untuk publik setelah kamu menyetujui ketentuan ini. Kamu bertanggung jawab penuh atas kebenaran isinya.</li>
          <li>Sertakan bukti yang relevan. Jangan memasukkan data pribadi pihak yang tidak terkait, seperti alamat rumah atau foto keluarga.</li>
          <li>Usulan informasi di canvas wajib terhubung ke informasi yang sudah ada dan dapat ditolak oleh pelapor atau moderator.</li>
          <li>Dilarang membuat laporan palsu, fitnah, ujaran kebencian, atau konten yang melanggar hukum.</li></ul>
        <h2>4. Penegakan</h2>
        <p>Moderator dapat menyembunyikan konten, menolak usulan, atau membatasi akun yang melanggar. Pihak yang disebut dalam laporan dapat mengajukan sanggahan. Untuk proses hukum, misalnya kasus pencemaran nama baik, ScamTracker dapat membuka identitas terverifikasi pemilik akun kepada pihak berwenang sesuai hukum yang berlaku. Setiap pembukaan identitas tercatat.</p>
        <h2>5. Ekspor dokumen</h2>
        <p>Dokumen PDF dari ScamTracker merangkum laporan dan informasi komunitas untuk membantu pelaporan ke pihak berwajib. Dokumen tersebut bukan alat bukti resmi; sertakan bukti asli yang kamu miliki.</p>
      </article>
    </Page>
  );
}
