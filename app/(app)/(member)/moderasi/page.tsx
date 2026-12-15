import { redirect } from 'next/navigation';
import { Moderation } from '@/components/app/moderation';
import { Page, PageHeader } from '@/components/app/shell';
import { getMe } from '@/lib/session';

export default async function ModerationPage() {
  const me = await getMe();
  if (!me || me.recoveryRequired || !me.staffRole) redirect('/beranda');
  return (
    <Page wide>
      <PageHeader eyebrow={me.staffRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Moderator'} title="Moderasi"
        description="Laporan dan informasi tayang langsung. Moderasi bekerja setelah tayang lewat laporan konten dan sanggahan dari pengguna." />
      <Moderation superAdmin={me.staffRole === 'SUPER_ADMIN'} selfId={me.persona.publicId} />
    </Page>
  );
}
