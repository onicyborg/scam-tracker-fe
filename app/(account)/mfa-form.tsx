'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { AccountInput } from './account-input';

export function MfaForm({ enrollment = false, enabled = false }: { enrollment?: boolean; enabled?: boolean }) {
  const router = useRouter();
  const [recovery, setRecovery] = useState(false);
  const [key, setKey] = useState('');
  const [backup, setBackup] = useState<string[]>([]);
  const [active, setActive] = useState(enabled);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/two-factor/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error();
      if (action === 'enable') {
        const result: { totpURI: string; backupCodes: string[] } = await response.json();
        setKey(new URL(result.totpURI).searchParams.get('secret') ?? '');
        setBackup(result.backupCodes);
      } else if (enrollment) {
        setActive(true);
        setKey('');
      } else {
        router.replace('/akun/keamanan');
      }
    } catch {
      setError('Verifikasi belum berhasil. Periksa isianmu atau masuk kembali.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="mfa-title">
      {enrollment
        ? <h2 id="mfa-title" className="text-lg font-semibold">Autentikasi dua faktor</h2>
        : <h1 id="mfa-title" className="text-3xl font-semibold">Verifikasi masuk</h1>}
      {active && <p role="status">Autentikasi dua faktor aktif.</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {enrollment && !active && !key && (
        <form className="space-y-3" onSubmit={event => void submit(event, 'enable')}>
          <AccountInput label="Kata sandi untuk MFA" id="mfa-password" name="password" type="password" autoComplete="current-password" maxLength={128} required />
          <Button type="submit" disabled={pending}>Siapkan aplikasi autentikator</Button>
        </form>
      )}
      {key && <p>Masukkan kunci ini ke aplikasi autentikator. <code className="block break-all">{key}</code></p>}
      {backup.length > 0 && (
        <div className="rounded-md border border-border p-3">
          <p>Simpan kode pemulihan ini di tempat aman.</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 font-mono text-sm">{backup.map(code => <li key={code}>{code}</li>)}</ul>
        </div>
      )}
      {(!enrollment || (key && !active)) && (
        <form className="space-y-3" onSubmit={event => void submit(event, recovery ? 'verify-backup-code' : 'verify-totp')}>
          <AccountInput label={recovery ? 'Kode pemulihan' : 'Kode autentikator'} id="mfa-code" name="code"
            inputMode={recovery ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength={recovery ? 64 : 6} required />
          <Button type="submit" disabled={pending}>Verifikasi</Button>
        </form>
      )}
      {!enrollment && (
        <Button type="button" variant="link" onClick={() => setRecovery(!recovery)}>
          {recovery ? 'Pakai aplikasi autentikator' : 'Pakai kode pemulihan'}
        </Button>
      )}
    </section>
  );
}
