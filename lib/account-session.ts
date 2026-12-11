import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function hasActiveSession() {
  const apiOrigin = process.env.API_ORIGIN;
  if (!apiOrigin) return false;

  const cookie = (await headers()).get('cookie');
  if (!cookie) return false;

  const account = await fetch(new URL('/api/v1/me', apiOrigin), {
    headers: { cookie },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return account?.status === 200;
}

export async function redirectSignedIn() {
  if (await hasActiveSession()) redirect('/akun/keamanan');
}
