'use client';

import { type FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

const fields = {
  name: { label: 'Alias', type: 'text', autocomplete: 'nickname' },
  email: { label: 'Email', type: 'email', autocomplete: 'email' },
  password: { label: 'Kata sandi', type: 'password', autocomplete: 'current-password' },
  newPassword: { label: 'Kata sandi baru', type: 'password', autocomplete: 'new-password' },
} as const;

const forms = {
  register: { title: 'Buat akun', action: 'Daftar', endpoint: 'sign-up/email', fields: ['name', 'email', 'password'] },
  login: { title: 'Masuk', action: 'Masuk', endpoint: 'sign-in/email', fields: ['email', 'password'] },
  request: { title: 'Lupa kata sandi', action: 'Kirim tautan reset', endpoint: 'request-password-reset', fields: ['email'] },
  reset: { title: 'Atur ulang kata sandi', action: 'Simpan kata sandi', endpoint: 'reset-password', fields: ['newPassword'] },
} as const;

export function AccountForm({ mode, token }: { mode: keyof typeof forms; token?: string }) {
  const router = useRouter();
  const form = forms[mode];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setNotice('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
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
      if (mode === 'register') router.push('/verifikasi-email?status=sent');
      if (mode === 'login') router.push(result.twoFactorRedirect ? '/masuk/mfa' : '/akun/keamanan');
      if (mode === 'request') setNotice('Jika email terdaftar, tautan reset akan dikirim.');
      if (mode === 'reset') router.push('/masuk?status=reset');
    } catch {
      setError('Koneksi terputus. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1 className="mb-7 text-3xl font-semibold tracking-tight">{form.title}</h1>
      {mode === 'reset' && !token ? (
        <p>Tautan reset tidak tersedia. <Link className="text-primary underline" href="/lupa-password">Minta tautan baru</Link>.</p>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          {form.fields.map(name => {
            const field = fields[name];
            const isPassword = field.type === 'password';
            return (
              <div key={name}>
                <label htmlFor={name} className="mb-2 block text-sm font-medium">{field.label}</label>
                <input id={name} name={name} type={field.type} required
                  autoComplete={mode === 'register' && isPassword ? 'new-password' : field.autocomplete}
                  minLength={isPassword && mode !== 'login' ? 12 : undefined}
                  maxLength={isPassword ? 128 : name === 'name' ? 30 : 254}
                  className="min-h-11 w-full rounded-md border border-input bg-card px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
              </div>
            );
          })}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <Button type="submit" className="min-h-11 w-full" disabled={pending}>
            {pending ? 'Memproses…' : form.action}
          </Button>
        </form>
      )}
      <nav aria-label="Akses akun" className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {mode !== 'login' && <Link className="text-primary underline" href="/masuk">Masuk</Link>}
        {mode !== 'register' && <Link className="text-primary underline" href="/daftar">Buat akun</Link>}
        {mode === 'login' && <Link className="text-primary underline" href="/lupa-password">Lupa kata sandi?</Link>}
      </nav>
    </>
  );
}
