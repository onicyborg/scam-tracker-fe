'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BadgeCheck, Bell, ChevronsUpDown, ExternalLink, LogOut, Shield, VenetianMask, Menu, X, LogIn } from 'lucide-react';
import { BellIcon, CompassIcon, FilesIcon, HouseIcon, MapIcon, SearchIcon, ShieldAlertIcon, type AnimatedIcon } from '@/components/motion/animated-icons';
import { DropdownMenu } from 'radix-ui';
import { BrandLink } from '@/components/brand-link';
import { Avatar } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import type { Me } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SlideIndicator } from '@/components/motion/slide-indicator';

type Item = { href: string; label: string; icon: AnimatedIcon; hint: string; when?: 'member' | 'staff' };
const groups: { label: string; items: Item[] }[] = [
  { label: 'Telusuri', items: [
    { href: '/beranda', label: 'Beranda', icon: HouseIcon, hint: 'Ringkasan aktivitasmu', when: 'member' },
    { href: '/cek', label: 'Cek tujuan', icon: SearchIcon, hint: 'Rekening, e-wallet, QRIS, nomor HP' },
    { href: '/laporan', label: 'Jelajahi laporan', icon: CompassIcon, hint: 'Laporan publik dan diskusinya' },
    { href: '/peta', label: 'Peta', icon: MapIcon, hint: 'Sebaran laporan per wilayah' },
  ] },
  { label: 'Milikku', items: [
    { href: '/laporan-saya', label: 'Laporan saya', icon: FilesIcon, hint: 'Laporan yang kamu buat', when: 'member' },
    { href: '/notifikasi', label: 'Notifikasi', icon: BellIcon, hint: 'Balasan, usulan, keputusan', when: 'member' },
  ] },
  { label: 'Staf', items: [
    { href: '/moderasi', label: 'Moderasi', icon: ShieldAlertIcon, hint: 'Laporan konten, pengguna, staf', when: 'staff' },
  ] },
];

export function AppShell({ me, children }: { me: Me | null; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(false); }
  const signedIn = me && !me.recoveryRequired ? me : null;
  const allowed = (item: Item) => !item.when || (item.when === 'member' && !!signedIn) || (item.when === 'staff' && !!signedIn?.staffRole);
  const visible = groups.map(group => ({ ...group, items: group.items.filter(allowed) })).filter(group => group.items.length);
  const active = (href: string) => pathname === href || (href !== '/laporan' && pathname.startsWith(href + '/')) || (href === '/laporan' && pathname.startsWith('/laporan/'));

  const nav = (
    <div className="flex h-full flex-col gap-2">
      <div className="flex h-14 items-center px-4"><BrandLink /></div>
      <nav aria-label="Navigasi utama" className="relative flex-1 overflow-y-auto px-2">
        <SlideIndicator selector='[aria-current="page"]' className="rounded-lg bg-accent" />
        {visible.map(group => (
          <div key={group.label} className="mb-4 last:mb-0">
            <p className="px-3 pb-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map(({ href, label, icon: Icon, hint }) => (
                <li key={href}>
                  <Link href={href} aria-current={active(href) ? 'page' : undefined}
                    className={cn('group relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors motion-reduce:transition-none',
                      active(href) ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    <Icon className={cn('size-[18px] shrink-0', active(href) && 'text-primary')} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground/80">{hint}</span>
                    </span>
                    {href === '/notifikasi' && !!signedIn?.unreadNotifications &&
                      <span className="rounded-full bg-warning px-1.5 text-xs font-semibold text-black tabular-nums">{signedIn.unreadNotifications}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t p-3">
        {signedIn ? (
          <ProfileMenu me={signedIn} current={pathname === '/akun'} onNavigate={() => setOpen(false)} />
        ) : me?.recoveryRequired ? (
          <Link href="/akun?tab=keamanan" className="text-sm text-warning underline">Pulihkan MFA akunmu</Link>
        ) : (
          <div className="grid gap-2">
            <Button asChild><Link href="/masuk"><LogIn className="size-4" /> Masuk</Link></Button>
            <Button asChild variant="outline"><Link href="/daftar">Buat akun gratis</Link></Button>
          </div>
        )}
        <p className="mt-3 flex gap-3 px-2 text-xs text-muted-foreground">
          <Link className="hover:text-foreground" href="/syarat">Syarat</Link>
          <Link className="hover:text-foreground" href="/privasi">Privasi</Link>
          <Link className="hover:text-foreground" href="/">Tentang</Link>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a href="#konten" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Lewati ke konten</a>
      <aside className="sticky top-0 hidden h-dvh border-r bg-sidebar lg:block">{nav}</aside>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background/90 px-3 backdrop-blur lg:hidden">
        <BrandLink />
        <div className="flex items-center gap-1">
          {signedIn && <Link href="/notifikasi" className="relative grid size-11 place-items-center rounded-md hover:bg-muted" aria-label="Notifikasi">
            <Bell className="size-5" />{!!signedIn.unreadNotifications && <span className="absolute right-2 top-2 size-2 rounded-full bg-warning" />}
          </Link>}
          <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-muted" aria-expanded={open} aria-controls="menu-seluler" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu className="size-5" />
          </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" id="menu-seluler">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Tutup menu" onClick={() => setOpen(false)} />
          <div className="st-drawer absolute inset-y-0 left-0 w-[min(86vw,300px)] border-r bg-sidebar">
            <button type="button" className="absolute right-2 top-3 grid size-10 place-items-center rounded-md hover:bg-muted" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="size-5" /></button>
            {nav}
          </div>
        </div>
      )}
      <main id="konten" className="min-w-0">
        {signedIn?.suspended && <div className="border-b border-destructive/40 bg-danger-surface px-4 py-2.5 text-sm">
          Akunmu sedang dibatasi{signedIn.suspended.until ? ' sampai ' + new Date(signedIn.suspended.until).toLocaleDateString('id-ID') : ''}: {signedIn.suspended.reason}
        </div>}
        {children}
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="mb-1.5 font-mono text-xs uppercase tracking-[0.14em] text-primary">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={cn('mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8', wide ? 'max-w-[1500px]' : 'max-w-6xl')}>{children}</div>;
}

const accountLinks = [
  { tab: 'verifikasi', label: 'Verifikasi & data diri', icon: BadgeCheck },
  { tab: 'persona', label: 'Persona publik', icon: VenetianMask },
  { tab: 'keamanan', label: 'Keamanan', icon: Shield },
] as const;

/** Account entry at the foot of the sidebar: opens upward with the account sections and sign-out. */
function ProfileMenu({ me, current, onNavigate }: { me: Extract<Me, { persona: unknown }>; current: boolean; onNavigate(): void }) {
  const verified = me.level === 'VERIFIED';
  const item = 'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm outline-none data-[highlighted]:bg-muted data-[highlighted]:text-foreground';
  async function signOut() {
    await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => undefined);
    window.location.replace('/');
  }
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={cn('group flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-muted',
        current && 'bg-accent')} aria-label={'Menu akun @' + me.persona.alias}>
        <Avatar persona={me.persona} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">@{me.persona.alias}</span>
          <span className={cn('block text-xs', verified ? 'text-primary' : 'text-warning')}>{verified ? 'Terverifikasi penuh' : 'Verifikasi belum lengkap'}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" align="start" sideOffset={8} collisionPadding={12}
          className="st-menu z-[70] w-[var(--radix-dropdown-menu-trigger-width)] min-w-60 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-[0_18px_48px_-12px_rgb(0_0_0/.6)]">
          <DropdownMenu.Label className="flex items-center gap-3 px-2.5 py-2">
            <Avatar persona={me.persona} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">@{me.persona.alias}</span>
              <span className="block truncate text-xs text-muted-foreground">{me.email}</span>
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Group>
            <DropdownMenu.Label className="px-2.5 pb-1 pt-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">Akun</DropdownMenu.Label>
            {accountLinks.map(({ tab, label, icon: Icon }) => (
              <DropdownMenu.Item key={tab} asChild onSelect={onNavigate}>
                <Link href={'/akun?tab=' + tab} className={item}>
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />{label}
                  {tab === 'verifikasi' && !verified && <span className="ml-auto size-2 rounded-full bg-warning" aria-label="Belum lengkap" />}
                </Link>
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Item asChild onSelect={onNavigate}>
              <Link href={'/profil/' + me.persona.publicId} className={item}>
                <ExternalLink className="size-4 text-muted-foreground" aria-hidden="true" />Lihat profil publik
              </Link>
            </DropdownMenu.Item>
          </DropdownMenu.Group>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item className={cn(item, 'text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive')} onSelect={() => void signOut()}>
            <LogOut className="size-4" aria-hidden="true" />Keluar
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
