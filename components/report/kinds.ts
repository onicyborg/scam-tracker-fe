import { AtSign, FileImage, FileText, Globe, Landmark, MapPin, NotebookPen, Phone, QrCode, UserRound, Wallet } from 'lucide-react';

export const kindMeta: Record<string, { label: string; icon: typeof Landmark; color: string; relations: string[] }> = {
  REPORT: { label: 'Laporan', icon: FileText, color: '#2DD4BF', relations: [] },
  BANK: { label: 'Rekening bank', icon: Landmark, color: '#7DD3FC', relations: ['Rekening penampung lanjutan', 'Dipakai untuk menerima transfer', 'Rekening atas nama yang sama'] },
  WALLET: { label: 'E-wallet', icon: Wallet, color: '#C4B5FD', relations: ['Dana dipindahkan ke sini', 'Dipakai untuk menerima pembayaran', 'Terhubung dengan nomor ini'] },
  QRIS: { label: 'QRIS', icon: QrCode, color: '#FDBA74', relations: ['QRIS yang dikirim pelaku', 'Merchant yang menerima pembayaran'] },
  PHONE: { label: 'Nomor HP / WA', icon: Phone, color: '#BEF264', relations: ['Nomor yang dipakai menghubungi', 'Terdaftar di e-wallet ini', 'Nomor admin grup'] },
  WEBSITE: { label: 'Situs web', icon: Globe, color: '#FDA4AF', relations: ['Situs yang dibagikan pelaku', 'Toko palsu', 'Halaman login palsu'] },
  SOCIAL: { label: 'Media sosial', icon: AtSign, color: '#F0ABFC', relations: ['Akun yang menawarkan', 'Akun lain milik pelaku', 'Akun yang menyebarkan iklan'] },
  PERSON: { label: 'Nama yang dipakai', icon: UserRound, color: '#FDE68A', relations: ['Nama pemilik rekening', 'Nama yang dipakai saat chat'] },
  LOCATION: { label: 'Lokasi', icon: MapPin, color: '#5EEAD4', relations: ['Lokasi kejadian', 'Lokasi penarikan dana', 'Alamat yang diakui pelaku'] },
  EVIDENCE: { label: 'Bukti', icon: FileImage, color: '#93C5FD', relations: ['Tangkapan layar percakapan', 'Bukti transfer', 'Bukti tambahan'] },
  NOTE: { label: 'Catatan', icon: NotebookPen, color: '#CBD5E1', relations: ['Pola yang sama di laporan lain', 'Temuan tambahan'] },
};

/** `rootLabel` names the canvas root where it is not a report, such as a public-source room. */
export const kindLabel = (kind: string, rootLabel?: string) => (kind === 'REPORT' && rootLabel) || (kindMeta[kind]?.label ?? kind);
export const SOURCE_ROOT_LABEL = 'Sumber publik';
export const statusText: Record<string, string> = { APPROVED: 'Disetujui', PROPOSED: 'Usulan', REJECTED: 'Ditolak' };
export const valueLabel: Record<string, string> = {
  BANK: 'Nomor rekening', WALLET: 'Nomor e-wallet', QRIS: 'Kode QRIS (teks hasil pindai)', PHONE: 'Nomor HP / WhatsApp',
  WEBSITE: 'Alamat situs', SOCIAL: 'Nama akun', PERSON: 'Nama atau julukan', NOTE: 'Ringkasan catatan', EVIDENCE: 'Judul bukti (opsional)',
};
