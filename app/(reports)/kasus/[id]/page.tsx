import type { Metadata } from 'next';
import { CaseWorkspace } from '@/components/cases/workspace';

export const metadata: Metadata = { title: 'Ruang investigasi', robots: { index: false, follow: false } };

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseWorkspace key={id} id={id} />;
}
