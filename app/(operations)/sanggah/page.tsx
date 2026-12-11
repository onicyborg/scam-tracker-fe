import { DisputeStart } from '@/components/operations/disputes';
export default async function DisputePage({ searchParams }: { searchParams: Promise<{ publikasi?: string }> }) {
  return <DisputeStart initialPublication={(await searchParams).publikasi} />;
}
