import type { Metadata } from 'next';
import { CaseList } from '@/components/cases/case-list';

export const metadata: Metadata = { title: 'Kasus saya', robots: { index: false, follow: false } };

export default function CasesPage() {
  return <CaseList />;
}
