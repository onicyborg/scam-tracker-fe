import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Me } from './types';

/** Reads the signed-in account on the server. Returns null for guests or when the API is unreachable. */
export async function getMe(): Promise<Me | null> {
  const apiOrigin = process.env.API_ORIGIN;
  const cookie = (await headers()).get('cookie');
  if (!apiOrigin || !cookie) return null;
  const response = await fetch(new URL('/api/v1/me', apiOrigin), {
    headers: { cookie }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return response?.ok ? await response.json() as Me : null;
}

export async function redirectSignedIn() {
  const me = await getMe();
  if (me) redirect(me.recoveryRequired ? '/akun?tab=keamanan' : '/beranda');
}
