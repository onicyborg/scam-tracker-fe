import { checkerPaths } from '@/contracts/checker-v1';
import { forwardChecker } from '@/lib/checker-proxy';

export async function POST(request: Request, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (type !== 'bank' && type !== 'wallet' && type !== 'qris') return new Response(null, { status: 404 });
  return forwardChecker(checkerPaths[type], request);
}
