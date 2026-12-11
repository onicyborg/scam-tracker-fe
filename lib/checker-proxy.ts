const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export async function forwardChecker(path: string, request?: Request) {
  const origin = process.env.API_ORIGIN;
  if (!origin) return Response.json({ status: 'SERVICE_UNAVAILABLE' }, { status: 503, headers });
  try {
    let body: Uint8Array<ArrayBuffer> | undefined;
    if (request) {
      if (!request.headers.get('content-type')?.startsWith('application/json') || !request.body) {
        return Response.json({ status: 'INVALID_INPUT' }, { status: 400, headers });
      }
      const reader = request.body.getReader();
      const buffer = new Uint8Array(4096);
      let size = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (size + chunk.value.length > buffer.length) {
          await reader.cancel();
          return Response.json({ status: 'INVALID_INPUT' }, { status: 413, headers });
        }
        buffer.set(chunk.value, size);
        size += chunk.value.length;
      }
      body = buffer.subarray(0, size);
    }
    const result = await fetch(new URL(path, origin), {
      method: request ? 'POST' : 'GET',
      headers: request ? { 'Content-Type': 'application/json' } : undefined,
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const outgoing = new Headers(headers);
    outgoing.set('Content-Type', 'application/json');
    for (const key of ['retry-after', 'x-request-id']) {
      const value = result.headers.get(key);
      if (value) outgoing.set(key, value);
    }
    return new Response(result.body, { status: result.status, headers: outgoing });
  } catch {
    return Response.json({ status: 'SERVICE_UNAVAILABLE' }, { status: 503, headers });
  }
}
