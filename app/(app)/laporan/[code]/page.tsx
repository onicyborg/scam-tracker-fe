import { Suspense } from 'react';
import { Page } from '@/components/app/shell';
import { ReportRoom } from '@/components/report/room';
import { getMe } from '@/lib/session';

export default async function ReportPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const me = await getMe();
  return (
    <Page wide>
      <Suspense><ReportRoom code={code.toUpperCase()} viewerId={me && !me.recoveryRequired ? me.persona.publicId : undefined} /></Suspense>
    </Page>
  );
}
