import Image from 'next/image';
import Link from 'next/link';
import brandmark from '@/public/brandmark.png';

export function BrandLink() {
  return (
    <Link href="/" className="brand-link" aria-label="ScamTracker, beranda">
      <span className="brand-mark"><Image src={brandmark} alt="" width={34} height={34} /></span>
      <span>Scam<span className="brand-name-accent">Tracker</span></span>
    </Link>
  );
}
