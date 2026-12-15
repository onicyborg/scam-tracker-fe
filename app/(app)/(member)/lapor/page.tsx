import Link from 'next/link';
import { Check, Circle } from 'lucide-react';
import { Page, PageHeader } from '@/components/app/shell';
import { ReportWizard } from '@/components/report/wizard';
import { Button } from '@/components/ui/button';
import { getMe } from '@/lib/session';

export default async function NewReportPage() {
  const me = await getMe();
  const ready = me && !me.recoveryRequired && me.level === 'VERIFIED';
  return (
    <Page>
      <PageHeader eyebrow="Laporan baru" title="Buat laporan" description="Empat langkah singkat. Draf tersimpan otomatis di perangkat ini." />
      {ready ? <ReportWizard /> : me && !me.recoveryRequired ? (
        <section className="st-card max-w-xl p-6">
          <h2 className="text-lg font-semibold">Lengkapi verifikasi dulu</h2>
          <p className="mt-1 text-sm text-muted-foreground">Agar laporan dapat dipertanggungjawabkan, pelapor wajib terverifikasi. Data dirimu tidak ditampilkan ke publik.</p>
          <ul className="my-5 space-y-2.5 text-sm">
            {([['Email terverifikasi', me.checklist.email], ['Nomor WhatsApp terverifikasi', me.checklist.phone], ['Data diri (nama lengkap, tanggal lahir, gender)', me.checklist.profile]] as const).map(([label, done]) =>
              <li key={label} className="flex items-center gap-2">{done ? <Check className="size-5 text-primary" /> : <Circle className="size-5 text-muted-foreground" />}<span className={done ? 'text-muted-foreground line-through' : ''}>{label}</span></li>)}
          </ul>
          <Button asChild><Link href="/akun">Lengkapi sekarang</Link></Button>
        </section>
      ) : <p>Masuk untuk membuat laporan.</p>}
    </Page>
  );
}
