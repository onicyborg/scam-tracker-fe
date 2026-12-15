'use client';

import { sileo } from 'sileo';

import { type FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, LockKeyhole, LogIn, UserRoundPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AccountHeading } from '@/components/account/account-heading';
import { AccountInput } from '@/components/account/account-input';

const fields = {
  name: { label: 'Alias publik (3–30 huruf kecil, angka, - atau _)', type: 'text', autocomplete: 'nickname' },
  email: { label: 'Email', type: 'email', autocomplete: 'email' },
  password: { label: 'Kata sandi', type: 'password', autocomplete: 'current-password' },
  newPassword: { label: 'Kata sandi baru', type: 'password', autocomplete: 'new-password' },
  confirmPassword: { label: 'Ulangi kata sandi', type: 'password', autocomplete: 'new-password' },
} as const;

const forms = {
  register: { title: 'Buat akun', icon: UserRoundPlus, description: 'Alias adalah nama samaran yang tampil ke publik. Kamu bisa mengubahnya nanti.', action: 'Daftar', endpoint: 'sign-up/email', fields: ['name', 'email', 'password', 'confirmPassword'] },
  login: { title: 'Masuk', icon: LogIn, description: 'Gunakan email yang terdaftar di ScamTracker.', action: 'Masuk', endpoint: 'sign-in/email', fields: ['email', 'password'] },
  request: { title: 'Lupa kata sandi', icon: KeyRound, description: 'Masukkan email untuk meminta tautan reset kata sandi.', action: 'Kirim tautan reset', endpoint: 'request-password-reset', fields: ['email'] },
  reset: { title: 'Atur ulang kata sandi', icon: LockKeyhole, description: 'Pilih kata sandi baru untuk akunmu.', action: 'Simpan kata sandi', endpoint: 'reset-password', fields: ['newPassword', 'confirmPassword'] },
} as const;

export function AccountForm({ mode, token }: { mode: keyof typeof forms; token?: string }) {
  const router = useRouter();
  const form = forms[mode];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  // Once a mismatch was reported, re-check on every keystroke so the message clears as soon as both match.
  const [mismatch, setMismatch] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  function recheck(form: HTMLFormElement | null) {
    if (!form || !confirmChecked) return;
    const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '';
    setMismatch(value('confirmPassword') !== (value('password') || value('newPassword')));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if ('confirmPassword' in data) {
      if (data.confirmPassword !== (data.password ?? data.newPassword)) {
        setMismatch(true);
        setConfirmChecked(true);
        event.currentTarget.querySelector<HTMLInputElement>('#confirmPassword')?.focus();
        return;
      }
      delete data.confirmPassword;
    }
    setPending(true);
    if (mode === 'register') data.callbackURL = '/verifikasi-email';
    if (mode === 'request') data.redirectTo = '/reset-password';
    if (token) data.token = token;

    try {
      const response = await fetch('/api/auth/' + form.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.code === 'INVALID_ALIAS' ? 'Pilih alias lain yang tersedia.' :
          response.status === 429 ? 'Terlalu banyak percobaan. Coba lagi nanti.' :
          'Permintaan gagal. Periksa isianmu atau coba lagi.');
        return;
      }
      if (mode === 'register') { sileo.success({ title: 'Pendaftaran berhasil' }); router.push('/verifikasi-email?status=sent'); }
      if (mode === 'login') window.location.replace(result.twoFactorRedirect ? '/masuk/mfa' : '/beranda');
      if (mode === 'request') sileo.info({ title: 'Jika email terdaftar, tautan reset akan dikirim.' });
      if (mode === 'reset') { sileo.success({ title: 'Kata sandi diperbarui' }); router.push('/masuk?status=reset'); }
    } catch {
      setError('Koneksi terputus. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <AccountHeading title={form.title} icon={form.icon}>{form.description}</AccountHeading>
      {mode === 'reset' && !token ? (
        <p>Tautan reset tidak tersedia. <Link className="text-primary underline" href="/lupa-password">Minta tautan baru</Link>.</p>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          {form.fields.map(name => {
            const field = fields[name];
            const isPassword = field.type === 'password';
            const isConfirm = name === 'confirmPassword';
            return (
              <AccountInput key={name} label={field.label} id={name} name={name} type={field.type} required
                autoComplete={mode === 'register' && isPassword ? 'new-password' : field.autocomplete}
                minLength={isPassword && mode !== 'login' ? 12 : undefined}
                maxLength={isPassword ? 128 : name === 'name' ? 30 : 254}
                hint={isPassword && mode !== 'login' && !isConfirm ? 'Minimal 12 karakter.' : undefined}
                error={isConfirm && mismatch ? 'Kata sandi tidak sama. Ketik ulang kata sandi yang sama.' : undefined}
                onChange={isConfirm || isPassword ? event => recheck(event.currentTarget.form) : undefined}
              />
            );
          })}
          {error && <p role="alert" className="account-notice">{error}</p>}
          <Button type="submit" className="account-submit" disabled={pending}>
            {pending ? 'Memproses…' : form.action}
          </Button>
        </form>
      )}
      <nav aria-label="Akses akun" className="account-nav">
        {mode !== 'login' && <Link href="/masuk">Masuk</Link>}
        {mode !== 'register' && <Link href="/daftar">Buat akun</Link>}
        {mode === 'login' && <Link href="/lupa-password">Lupa kata sandi?</Link>}
      </nav>
    </>
  );
}
