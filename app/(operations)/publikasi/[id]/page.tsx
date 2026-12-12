import { PublicEvidence } from '@/components/operations/public-evidence';

export default async function Publication({ params }: { params: Promise<{ id: string }> }) {
  return <PublicEvidence id={(await params).id} />;
}
