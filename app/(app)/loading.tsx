import { Page } from '@/components/app/shell';

/** Shown instantly while the next page's data loads, so navigation never feels frozen. */
export default function Loading() {
  return (
    <Page>
      <div role="status" aria-label="Memuat halaman" className="st-skeleton space-y-6">
        <div className="space-y-3"><div className="h-3 w-28 rounded bg-muted" /><div className="h-8 w-72 max-w-full rounded bg-muted" /><div className="h-4 w-[32rem] max-w-full rounded bg-muted" /></div>
        <div className="h-12 rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2"><div className="h-40 rounded-xl bg-muted" /><div className="h-40 rounded-xl bg-muted" /></div>
        <div className="h-56 rounded-xl bg-muted" />
      </div>
    </Page>
  );
}
