import contract from '../../../contracts/echo-v1.json';

export async function GET() {
  if (!process.env.API_ORIGIN) return Response.json({ status: 'unavailable' }, { status: 503 });

  const message = 'synthetic';
  try {
    const result = await fetch(new URL(contract.path, process.env.API_ORIGIN), {
      method: contract.method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message }),
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    const body = result.ok ? await result.json() : undefined;
    if (!body || body.message !== message || typeof body.requestId !== 'string' ||
        body.requestId !== result.headers.get('x-request-id')) {
      return Response.json({ status: 'unavailable' }, { status: 503 });
    }
    return Response.json({ status: 'ok', requestId: body.requestId });
  } catch {
    return Response.json({ status: 'unavailable' }, { status: 503 });
  }
}
