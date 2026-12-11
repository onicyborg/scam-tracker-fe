import { checkerPaths } from '@/contracts/checker-v1';
import { forwardChecker } from '@/lib/checker-proxy';

export function GET() {
  return forwardChecker(checkerPaths.providers);
}
