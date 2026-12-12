'use client';

import { Bell, Files, FolderOpen, House, Map as MapIcon, Menu, ScanLine, ShieldCheck, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { BrandLink } from './brand-link';
import { Button } from './ui/button';

const destinations = [
  { href: '/dashboard', label: 'Beranda', icon: House },
  { href: '/cek/hasil', label: 'Cek tujuan', icon: ScanLine },
  { href: '/laporan', label: 'Laporan saya', icon: Files },
  { href: '/kasus', label: 'Kasus', icon: FolderOpen },
  { href: '/peta', label: 'Peta', icon: MapIcon },
  { href: '/notifikasi', label: 'Notifikasi', icon: Bell },
  { href: '/akun/keamanan', label: 'Keamanan akun', icon: ShieldCheck },
];

export function WorkspaceShell({ children, staffRole }: { children: ReactNode; staffRole?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const nav = <nav aria-label="Navigasi utama" className="grid gap-1 p-3">
    {(staffRole === 'MODERATOR' || staffRole === 'SUPER_ADMIN' ? [...destinations, {href: '/admin', label: 'Moderasi platform', icon: ShieldCheck}] : destinations).map(({ href, label, icon: Icon }) => {
      const active = pathname === href || pathname.startsWith(href + '/');
      return <Link key={href} href={href} aria-current={active ? 'page' : undefined}
        title={label} aria-label={label} onClick={() => setOpen(false)}
        className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-white transition-colors hover:bg-sidebar-accent focus-visible:outline-2 aria-[current=page]:bg-sidebar-primary motion-reduce:transition-none">
        <Icon size={18} aria-hidden="true" /><span className="nav-label">{label}</span>
      </Link>;
    })}
  </nav>;
  return <div className="reports-shell min-h-svh bg-background md:grid md:grid-cols-[220px_minmax(0,1fr)]">
    <aside className="sticky top-0 hidden h-svh overflow-y-auto bg-sidebar md:block">
      <div className="bg-sidebar px-3 py-4"><BrandLink /></div>{nav}
    </aside>
    <div className="min-w-0">
      <div className="flex items-center justify-between border-b bg-card px-4 py-2 md:hidden"><BrandLink />
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild><Button variant="outline"><Menu />Menu</Button></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
            <Dialog.Content className="workspace-drawer fixed inset-y-0 left-0 z-50 w-72 max-w-[90vw] overflow-y-auto bg-sidebar" aria-describedby={undefined}>
              <div className="flex items-center justify-between bg-card px-4 py-3"><Dialog.Title className="font-semibold">Menu</Dialog.Title><Dialog.Close asChild><Button variant="ghost" aria-label="Tutup menu"><X /></Button></Dialog.Close></div>{nav}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <main className="mx-auto w-full max-w-[100rem] px-4 py-5 sm:px-6 lg:px-8">{children}</main>
    </div>
  </div>;
}
