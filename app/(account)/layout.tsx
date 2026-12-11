import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-lg px-5 pb-12">
      <header className="border-b border-border py-6">
        <Link className="font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring" href="/">
          ScamTracker
        </Link>
      </header>
      <section className="pt-10 sm:pt-16">{children}</section>
    </main>
  );
}
