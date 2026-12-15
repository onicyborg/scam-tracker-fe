import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AccountPage } from '@/components/account/account-page';
import { Page, PageHeader } from '@/components/app/shell';
import { getMe } from '@/lib/session';

export default async function AkunPage() {
  const me = await getMe();
  if (!me) redirect('/masuk');
  return (
    <Page>
      <PageHeader title="Akun & verifikasi" description="Data dirimu privat. Publik hanya melihat persona samaranmu." />
      <Suspense><AccountPage me={me} /></Suspense>
    </Page>
  );
}
