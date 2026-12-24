import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LifeBuoy, ListChecks } from 'lucide-react';
import { Checker } from '@/components/app/checker';
import { Page, PageHeader } from '@/components/app/shell';
import { GuideLinks } from '@/components/checker/guide-links';
import { checkGuides, guidePath } from '@/lib/check-guides';
import { indexed } from '@/lib/seo';

type Props = { params: Promise<{ jenis: string }> };

async function findGuide({ params }: Props) {
  const { jenis } = await params;
  return checkGuides.find(guide => guide.slug === jenis) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const guide = await findGuide(props);
  return indexed({ title: guide.title, description: guide.description, path: guidePath(guide) });
}

const link = 'font-medium text-primary underline underline-offset-4';

export default async function CheckGuidePage(props: Props) {
  const guide = await findGuide(props);
  return (
    <Page>
      <PageHeader eyebrow="Cek sebelum bayar" title={guide.heading} description={guide.intro} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="st-card p-4 sm:p-6" aria-label={guide.heading}><Checker key={guide.slug} initialType={guide.type} /></section>
        <section className="st-card p-5">
          <h2 className="flex items-center gap-2 font-semibold"><ListChecks className="size-5 text-primary" aria-hidden="true" /> Pastikan juga ini</h2>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-mono marker:text-primary">
            {guide.steps.map(step => <li key={step} className="pl-1">{step}</li>)}
          </ol>
        </section>
      </div>

      <section className="mt-10" aria-labelledby="modus">
        <h2 id="modus" className="text-lg font-semibold tracking-tight">Modus yang sering terjadi</h2>
        <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {guide.schemes.map(scheme => (
            <div key={scheme.title} className="border-t pt-4">
              <dt className="font-semibold">{scheme.title}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{scheme.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="st-card mt-10 p-5 sm:p-6" aria-labelledby="telanjur">
        <h2 id="telanjur" className="flex items-center gap-2 text-lg font-semibold tracking-tight"><LifeBuoy className="size-5 text-warning" aria-hidden="true" /> Kalau sudah telanjur transfer</h2>
        <ol className="mt-3 max-w-3xl list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-mono marker:text-primary">
          <li className="pl-1">Segera hubungi bank atau e-wallet kamu lewat aplikasi atau call center resminya, dan minta transaksi itu ditindaklanjuti.</li>
          <li className="pl-1">Lapor ke Indonesia Anti-Scam Centre (IASC) milik OJK. Laporan hanya diterima di <a className={link} href="https://iasc.ojk.go.id" target="_blank" rel="noopener noreferrer">iasc.ojk.go.id</a>, jadi waspadai situs tiruannya.</li>
          {guide.report && <li className="pl-1">{guide.report.text} Alamatnya <a className={link} href={guide.report.href} target="_blank" rel="noopener noreferrer">{guide.report.label}</a>.</li>}
          <li className="pl-1">Simpan chat, bukti transfer, dan nomor pelaku. Jangan hapus percakapan sebelum semuanya disalin.</li>
          <li className="pl-1"><Link className={link} href="/lapor">Buat laporan di ScamTracker</Link> supaya orang lain yang mengecek tujuan yang sama ikut waspada.</li>
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">Waspadai juga orang yang menawarkan jasa mengembalikan uang dengan bayaran di muka.</p>
      </section>

      <GuideLinks title="Cek jenis tujuan lain" except={guide.slug} />
    </Page>
  );
}
