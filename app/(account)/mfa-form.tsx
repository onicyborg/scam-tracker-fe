'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AccountHeading } from './account-heading';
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
    <section className={enrollment ? 'security-panel space-y-4' : 'space-y-4'} aria-label="Autentikasi dua faktor">
      {enrollment
        ? <h2><ShieldCheck size={20} aria-hidden="true" /> Autentikasi dua faktor</h2>
        : <AccountHeading title="Verifikasi masuk" icon={ShieldCheck}>
            {recovery ? 'Gunakan salah satu kode pemulihan yang kamu simpan.' : 'Masukkan kode dari aplikasi autentikator.'}
          </AccountHeading>}
      {active && <p role="status" className="account-notice">Autentikasi dua faktor aktif.</p>}
      {error && <p role="alert" className="account-notice">{error}</p>}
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
          <Button type="submit" disabled={pending} className={enrollment ? undefined : 'account-submit'}>Verifikasi</Button>
        </form>
      )}
      {!enrollment && (
        <Button type="button" variant="link" className="min-h-11 px-0" onClick={() => setRecovery(!recovery)}>
          {recovery ? 'Pakai aplikasi autentikator' : 'Pakai kode pemulihan'}
        </Button>
      )}
    </section>
  );
}
