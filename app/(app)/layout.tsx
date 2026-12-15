import type { ReactNode } from 'react';
import { AppShell } from '@/components/app/shell';
import { getMe } from '@/lib/session';
import '@/components/account/account.css';
import './app.css';

export default async function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell me={await getMe()}>{children}</AppShell>;
}
