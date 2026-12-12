import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export default function StaffLayout({ children }: { children: ReactNode }) {
  const links = [['/admin', 'Antrean laporan'], ['/admin/sanggahan', 'Sanggahan'], ['/admin/privasi', 'Privasi'], ['/admin/operasi', 'Operasi'], ['/admin/forum', 'Moderasi forum'], ['/admin/peta', 'Kejadian peta']];
  return <>
    <nav aria-label="Area staf" className="mb-5 flex flex-wrap gap-1 border-b pb-2">
      {links.map(([href, text]) => <Button key={href} asChild variant="ghost" className="min-h-11 md:min-h-9"><Link href={href}>{text}</Link></Button>)}
    </nav>
    {children}
  </>;
}
