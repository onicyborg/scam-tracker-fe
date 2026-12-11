import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function redirectSignedIn() {
  const apiOrigin = process.env.API_ORIGIN;
  if (!apiOrigin) return;

  const cookie = (await headers()).get('cookie');
  if (!cookie) return;

  const account = await fetch(new URL('/api/v1/me', apiOrigin), {
    headers: { cookie },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (account?.status === 200) redirect('/akun/keamanan');
}
