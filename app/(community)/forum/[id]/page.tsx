import { ForumThread } from '@/components/phase07/forum';
export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ForumThread key={id} id={id} />;
}
