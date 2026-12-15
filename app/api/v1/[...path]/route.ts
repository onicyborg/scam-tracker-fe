import type { NextRequest } from 'next/server';
import { forwardAccountRequest } from '@/lib/account-proxy';

export const dynamic = 'force-dynamic';
const handle = (request: NextRequest) => forwardAccountRequest(request);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
