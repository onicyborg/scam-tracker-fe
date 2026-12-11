import type { NextRequest } from 'next/server';

export async function forwardAccountRequest(request: NextRequest) {
  const origin = process.env.API_ORIGIN;
  if (!origin) return Response.json({ message: 'Layanan akun belum tersedia.' }, { status: 503 });
  const target = new URL(origin);
  target.pathname = request.nextUrl.pathname;
  target.search = request.nextUrl.search;
  const headers = new Headers();
  for (const name of ['content-type', 'origin', 'referer', 'cookie', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest', 'idempotency-key']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const write = request.method === 'POST' || request.method === 'PATCH' || request.method === 'PUT';
    const options: RequestInit & { duplex?: 'half' } = {
      method: request.method,
      headers,
      body: write ? request.body : undefined,
      duplex: write ? 'half' : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(request.method === 'PUT' ? 30000 : 12000),
    };
    const upstream = await fetch(target, options);
    const output = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    for (const name of ['content-type', 'location', 'retry-after', 'x-request-id']) {
      const value = upstream.headers.get(name);
      if (value) output.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) output.append('Set-Cookie', cookie);
    return new Response(upstream.body, { status: upstream.status, headers: output });
  } catch {
    return Response.json({ message: 'Layanan akun sedang tidak tersedia.' }, { status: 503 });
  }
}
