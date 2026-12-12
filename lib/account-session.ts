import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function sessionProfile() {
  const apiOrigin = process.env.API_ORIGIN;
  if (!apiOrigin) return null;

  const cookie = (await headers()).get('cookie');
  if (!cookie) return null;

  const account = await fetch(new URL('/api/v1/me', apiOrigin), {
    headers: { cookie },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return account?.ok ? await account.json() as {staffRole?: string; recoveryRequired: boolean} : null;
}

export async function hasActiveSession() { return !!(await sessionProfile()); }

export async function redirectSignedIn() {
  const profile = await sessionProfile();
  if (profile) redirect(profile.recoveryRequired ? '/akun/keamanan' : '/dashboard');
}
