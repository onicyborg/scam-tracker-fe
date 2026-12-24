/** Public checker pages for one kind of destination. They hold general guidance only, never a reported number or name. */
export type CheckGuide = {
  slug: string; type: 'PHONE' | 'BANK' | 'WALLET' | 'QRIS'; label: string;
  /** Title for search results; the heading on the page may be shorter. */
  title: string; description: string; heading: string; intro: string;
  schemes: { title: string; text: string }[];
  steps: string[];
  /** Extra official channel for this kind, next to the bank and IASC. */
  report?: { text: string; label: string; href: string };
};

export const checkGuides: CheckGuide[] = [
  {
    slug: 'nomor-whatsapp', type: 'PHONE', label: 'Nomor HP / WhatsApp',
    title: 'Cek Nomor WhatsApp Penipu', heading: 'Cek nomor HP atau WhatsApp penipu',
    description: 'Cek nomor HP atau WhatsApp yang menghubungimu sebelum percaya. Cocokkan dengan laporan penipuan dari komunitas, gratis dan tanpa login.',
    intro: 'Dihubungi kurir, CS, atau penjual yang belum kamu kenal? Masukkan nomornya untuk melihat apakah pernah disebut dalam laporan penipuan.',
    schemes: [
      { title: 'Kurir atau ekspedisi palsu', text: 'Paketmu disebut hilang atau tertukar, lalu kamu diminta mengirim tangkapan layar akun belanja, memindai QR, atau mencairkan pinjaman untuk “pengembalian dana”.' },
      { title: 'CS marketplace atau e-wallet palsu', text: 'Pelaku membalas keluhanmu di media sosial atau mengirim surat berlogo, lalu mengarahkan ke nomor WhatsApp yang bukan milik perusahaan.' },
      { title: 'Petugas pajak atau Dukcapil palsu', text: 'Kamu diminta memperbarui data lewat telepon video, lalu memasang aplikasi dari tautan yang dikirim. Aplikasi itu dipakai untuk menguras rekening.' },
      { title: 'Rental, villa, atau tiket fiktif', text: 'Setelah uang muka dibayar, muncul biaya jaminan, asuransi, atau administrasi yang katanya akan dikembalikan.' },
    ],
    steps: [
      'Buka situs atau aplikasi resmi perusahaannya, lalu bandingkan nomor yang tercantum di sana.',
      'Jangan mengandalkan foto profil, logo, atau nama akun. Semuanya bisa ditiru.',
      'Jangan pernah memberikan OTP, PIN, atau kata sandi, dan jangan memasang aplikasi dari tautan chat.',
      'Kalau didesak cepat-cepat, tutup percakapan dan hubungi perusahaannya lewat kanal resmi.',
    ],
    report: { text: 'Laporkan nomor pelaku ke kanal aduan nomor milik Komdigi.', label: 'aduannomor.id', href: 'https://aduannomor.id' },
  },
  {
    slug: 'rekening', type: 'BANK', label: 'Rekening bank',
    title: 'Cek Rekening Penipu Sebelum Transfer', heading: 'Cek rekening penipu sebelum transfer',
    description: 'Cek nomor rekening BCA, BRI, BNI, Mandiri, SeaBank, dan bank lain sebelum transfer. Cocokkan dengan laporan penipuan, gratis dan tanpa login.',
    intro: 'Pilih bank dan masukkan nomor rekening tujuan. Kami mencocokkannya dengan laporan korban dan informasi yang dikumpulkan komunitas.',
    schemes: [
      { title: 'Penjual menghilang setelah ditransfer', text: 'Barang preloved, souvenir, atau gadget dijual murah di media sosial. Setelah uang masuk, pembeli diblokir.' },
      { title: 'Rekening atas nama orang lain', text: 'Nama pemilik rekening berbeda dengan nama penjual, dengan alasan rekening keluarga, admin, atau usaha bersama.' },
      { title: 'Uang muka lalu biaya tambahan', text: 'Setelah uang muka masuk, muncul biaya jaminan atau deposit kedua dan ketiga sebelum pesanan bisa diproses.' },
      { title: 'Bukti transfer palsu', text: 'Kalau kamu penjual, pelaku bisa mengirim bukti transfer hasil suntingan, lalu mendesak barang dikirim atau “kelebihan” uangnya dikembalikan.' },
    ],
    steps: [
      'Cocokkan nama pemilik rekening yang muncul di aplikasi bank dengan nama penjual atau usahanya.',
      'Pakai pembayaran di dalam marketplace. Tolak ajakan transfer langsung meskipun lebih murah.',
      'Kalau menerima pembayaran, periksa mutasi rekeningmu sendiri, bukan gambar bukti transfer.',
      'Berhenti saat diminta membayar lagi untuk mencairkan atau mengembalikan uang.',
    ],
    report: { text: 'Laporkan rekening pelaku ke layanan pengecekan rekening milik Komdigi.', label: 'cekrekening.id', href: 'https://cekrekening.id' },
  },
  {
    slug: 'e-wallet', type: 'WALLET', label: 'E-wallet',
    title: 'Cek Nomor DANA, GoPay, OVO, dan ShopeePay Penipu', heading: 'Cek nomor e-wallet penipu',
    description: 'Cek nomor DANA, GoPay, OVO, ShopeePay, dan LinkAja sebelum mengirim saldo. Cocokkan dengan laporan penipuan, gratis dan tanpa login.',
    intro: 'Pilih e-wallet dan masukkan nomor tujuannya. Satu nomor bisa terdaftar di beberapa e-wallet, jadi pilih yang sesuai dengan permintaan penjual.',
    schemes: [
      { title: 'Rekber palsu jual beli akun game', text: 'Admin grup meminta penjual mengirim “uang jaminan” ke e-wallet sebelum hasil penjualan dicairkan. Uang jaminan dan akunnya sama-sama hilang.' },
      { title: 'Mengaku salah transfer', text: 'Pelaku bilang salah mengirim saldo, lalu meminta kamu mengembalikannya ke nomor lain. Sering kali uangnya memang tidak pernah masuk.' },
      { title: 'Refund dengan syarat transfer', text: 'Pengembalian uang dijanjikan setelah kamu mengirim nominal unik lebih dulu. Setelah dikirim, syaratnya bertambah lagi.' },
      { title: 'Saldo atau top up setengah harga', text: 'Situs atau akun flash sale menjual saldo jauh di bawah nilainya, tetapi saldo tidak pernah masuk setelah dibayar.' },
    ],
    steps: [
      'Baca nama penerima yang muncul di aplikasi sebelum menekan kirim, walaupun sebagian hurufnya disamarkan.',
      'Kalau ada yang mengaku salah transfer, periksa riwayat saldomu dan minta mereka menghubungi layanan resmi e-wallet.',
      'Pilih sendiri layanan rekber lewat akun resminya, jangan lewat grup atau tautan dari lawan transaksi.',
      'Pengembalian uang yang benar tidak meminta kamu mengirim uang lebih dulu.',
    ],
    report: { text: 'Hubungi bantuan di dalam aplikasi e-wallet, lalu laporkan nomor pelaku ke kanal aduan nomor milik Komdigi.', label: 'aduannomor.id', href: 'https://aduannomor.id' },
  },
  {
    slug: 'qris', type: 'QRIS', label: 'QRIS',
    title: 'Cek QRIS Penipu Sebelum Bayar', heading: 'Cek QRIS sebelum membayar',
    description: 'Unggah atau pindai kode QRIS untuk mencocokkan identitas merchant dengan laporan penipuan sebelum kamu membayar. Gratis dan tanpa login.',
    intro: 'Pindai dengan kamera atau unggah gambar QRIS yang dikirim ke kamu. Kami membaca identitas merchant (NMID) di dalamnya tanpa melakukan pembayaran.',
    schemes: [
      { title: 'QR “pengembalian dana”', text: 'Kurir atau CS palsu mengirim QR dan menyebutnya kode refund atau pembatalan. Isinya tagihan, jadi uangmu yang keluar.' },
      { title: 'Diminta menunjukkan QRIS bayar', text: 'Pembeli palsu meminta kode bayar dari aplikasimu dengan alasan mau mengirim uang. Kode itu justru dipakai menarik saldomu.' },
      { title: 'Nama merchant tidak nyambung', text: 'Kamu memesan tiket atau roti, tetapi QRIS yang dikirim memakai nama toko lain yang tidak ada hubungannya.' },
      { title: 'Scan ulang untuk cetak tiket', text: 'Pembayaran pertama disebut belum terkonfirmasi, lalu kamu diminta memindai kode berikutnya agar tiket atau kuitansi terbit.' },
    ],
    steps: [
      'Baca nama merchant dan nominal di layar konfirmasi sebelum memasukkan PIN.',
      'Ingat aturan sederhananya: kalau kamu memindai lalu memasukkan PIN, uangmu keluar, bukan masuk.',
      'Jangan mengirim tangkapan layar kode bayar dari aplikasi bank atau e-wallet milikmu.',
      'Kalau nama merchant berbeda dengan tokonya, tanyakan lewat kanal resmi sebelum membayar.',
    ],
  },
];

export const guidePath = (guide: CheckGuide) => '/cek/' + guide.slug;

/** Every page search engines may index. Reports, public-source rooms, profiles and account pages are left out on purpose. */
export const indexedPaths = ['/', '/cek', ...checkGuides.map(guidePath), '/peta', '/syarat', '/privasi'];
