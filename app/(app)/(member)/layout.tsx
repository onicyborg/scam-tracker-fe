import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getMe } from '@/lib/session';

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!me) redirect('/masuk');
  return children;
}
