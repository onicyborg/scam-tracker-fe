import Link from 'next/link';
import { BrandLink } from '@/components/brand-link';
import './reports.css';

export default function ReportLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="reports-shell">
      <header className="report-header">
        <div className="report-container">
          <BrandLink />
          <nav aria-label="Area akun">
            <Link href="/dashboard">Laporan saya</Link>
            <Link href="/akun/keamanan">Keamanan akun</Link>
          </nav>
        </div>
      </header>
      <main className="report-container report-main">{children}</main>
    </div>
  );
}
