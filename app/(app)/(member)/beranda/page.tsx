import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Check, Circle, FilePlus2, Sparkles } from 'lucide-react';
import { CompassIcon, FilePlusIcon, MapIcon, SearchIcon } from '@/components/motion/animated-icons';
import { Avatar } from '@/components/app/avatar';
import { Page } from '@/components/app/shell';
import { Button } from '@/components/ui/button';
import { HomeFeed } from '@/components/app/home-feed';
import { getMe } from '@/lib/session';

const actions = [
  { href: '/cek', icon: SearchIcon, title: 'Cek tujuan', text: 'Rekening, e-wallet, QRIS, atau nomor HP sebelum transfer.' },
  { href: '/lapor', icon: FilePlusIcon, title: 'Buat laporan', text: 'Bagikan pengalamanmu dengan bukti agar orang lain waspada.' },
  { href: '/laporan', icon: CompassIcon, title: 'Bantu investigasi', text: 'Tambah petunjuk di canvas atau ikut diskusi laporan lain.' },
  { href: '/peta', icon: MapIcon, title: 'Lihat peta', text: 'Sebaran laporan per kota dan kabupaten.' },
];

export default async function HomePage() {
  const me = await getMe();
  if (!me) redirect('/masuk');
  if (me.recoveryRequired) return <Page><p>Pulihkan MFA di <Link className="text-primary underline" href="/akun?tab=keamanan">halaman akun</Link>.</p></Page>;
  const steps = [['Email terverifikasi', me.checklist.email], ['WhatsApp terverifikasi', me.checklist.phone], ['Data diri lengkap', me.checklist.profile]] as const;
  return (
    <Page>
      <section className="st-card relative mb-6 overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
        <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-5">
          <Avatar persona={me.persona} size={64} className="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">Selamat datang kembali,</p>
            <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">@{me.persona.alias}</h1>
          </div>
          <Button asChild size="lg" className="col-span-2 w-full sm:w-auto"><Link href="/lapor"><FilePlus2 className="size-4" /> Buat laporan</Link></Button>
        </div>
        {me.level !== 'VERIFIED' && <div className="relative mt-6 rounded-xl border border-warning/40 bg-warning-surface p-4">
          <p className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-warning" /> Satu langkah lagi untuk berkontribusi penuh</p>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">{steps.map(([label, done]) => <li key={label} className="flex items-center gap-2">
            {done ? <Check className="size-4 text-primary" /> : <Circle className="size-4 text-muted-foreground" />}<span className={done ? 'text-muted-foreground' : ''}>{label}</span></li>)}</ul>
          <Button asChild size="sm" className="mt-3"><Link href="/akun">Lengkapi verifikasi <ArrowRight className="size-4" /></Link></Button>
        </div>}
      </section>
      <section className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ href, icon: Icon, title, text }) => <Link key={href} href={href} className="st-card group p-5 transition-colors hover:border-primary/50 motion-reduce:transition-none">
          <span className="grid size-10 place-items-center rounded-lg bg-accent text-primary"><Icon className="size-5" /></span>
          <h2 className="mt-3 flex items-center gap-1 font-semibold">{title}<ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100 motion-reduce:transition-none" /></h2>
          <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        </Link>)}
      </section>
      <HomeFeed />
    </Page>
  );
}
