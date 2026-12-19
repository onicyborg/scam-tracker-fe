import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Page } from '@/components/app/shell';
import { ReportRoom } from '@/components/report/room';
import { getMe } from '@/lib/session';

// Public-source rooms name numbers of people who never reported here: keep them out of search engines.
export const metadata: Metadata = { title: 'Info dari sumber publik · ScamTracker', robots: { index: false, follow: false } };

export default async function SourceRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const me = await getMe();
  return (
    <Page wide>
      <Suspense><ReportRoom code={code.toUpperCase()} viewerId={me && !me.recoveryRequired ? me.persona.publicId : undefined} /></Suspense>
    </Page>
  );
}
