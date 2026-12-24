import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { checkGuides, guidePath } from '@/lib/check-guides';

export function GuideLinks({ title, except }: { title: string; except?: string }) {
  return (
    <nav aria-label={title} className="mt-8">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {checkGuides.filter(guide => guide.slug !== except).map(guide => (
          <li key={guide.slug}>
            <Link href={guidePath(guide)} className="group inline-flex min-h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:border-primary/60 hover:text-primary">
              {guide.label} <ArrowRight className="size-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
