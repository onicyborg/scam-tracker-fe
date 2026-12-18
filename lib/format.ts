const rupiahFormat = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
const timeFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
export const number = new Intl.NumberFormat('id-ID');

export const rupiah = (value: number) => rupiahFormat.format(value);
export const formatDate = (value: string | Date) => dateFormat.format(new Date(value));
export const formatTime = (value: string | Date) => timeFormat.format(new Date(value));

export function relative(value: string | Date) {
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'baru saja';
  if (seconds < 3600) return Math.floor(seconds / 60) + ' menit lalu';
  if (seconds < 86400) return Math.floor(seconds / 3600) + ' jam lalu';
  if (seconds < 7 * 86400) return Math.floor(seconds / 86400) + ' hari lalu';
  return formatDate(value);
}

export const fileSize = (bytes: number) => bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1024 / 1024).toFixed(1) + ' MB';

const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "2026-10" → "Oktober 2026". */
export const formatMonth = (month: string) => monthFormat.format(new Date(month + '-01T00:00:00Z'));
