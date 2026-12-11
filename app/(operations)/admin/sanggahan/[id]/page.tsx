import { DisputeDetails } from '@/components/operations/disputes';
export default async function AdminDispute({ params }: { params: Promise<{ id: string }> }) {
  return <DisputeDetails id={(await params).id} staff />;
}
