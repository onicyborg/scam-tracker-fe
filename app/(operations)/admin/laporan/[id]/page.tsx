import { ReviewDetails } from '@/components/operations/moderation';

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  return <ReviewDetails id={(await params).id} />;
}
