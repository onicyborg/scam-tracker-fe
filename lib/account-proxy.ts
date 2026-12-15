import type { NextRequest } from 'next/server';

const forwarded = ['content-type', 'origin', 'referer', 'cookie', 'idempotency-key', 'x-file-name', 'user-agent', 'range', 'if-none-match'];

/** Forwards a browser request to the API so cookies stay first-party on the web origin. */
export async function forwardAccountRequest(request: NextRequest) {
  const origin = process.env.API_ORIGIN;
  if (!origin) return Response.json({ code: 'SERVICE_UNAVAILABLE' }, { status: 503 });
  const target = new URL(origin);
  target.pathname = request.nextUrl.pathname;
  target.search = request.nextUrl.search;
  const headers = new Headers();
  for (const name of forwarded) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upload = request.method === 'POST' && target.pathname === '/api/v1/uploads';
  // File responses carry their own private cache, ETag and byte ranges so images and video are not re-downloaded on every view.
  const file = request.method === 'GET' && target.pathname.startsWith('/api/v1/files/');
  try {
    const write = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;
    const options: RequestInit & { duplex?: 'half' } = {
      method: request.method, headers, body: write ? request.body : undefined, duplex: write ? 'half' : undefined,
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(upload || file ? 60000 : 20000),
    };
    const upstream = await fetch(target, options);
    const output = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    const passed = ['content-type', 'content-disposition', 'content-security-policy', 'x-content-type-options', 'location', 'retry-after', 'x-request-id'];
    if (file) passed.push('cache-control', 'etag', 'content-length', 'content-range', 'accept-ranges');
    for (const name of passed) {
      const value = upstream.headers.get(name);
      if (value) output.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) output.append('Set-Cookie', cookie);
    return new Response(upstream.body, { status: upstream.status, headers: output });
  } catch {
    return Response.json({ code: 'SERVICE_UNAVAILABLE' }, { status: 503 });
  }
}
