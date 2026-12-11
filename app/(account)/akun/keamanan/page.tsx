'use client';

import { type FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { CircleCheck, LogOut, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MfaForm } from '../../mfa-form';
import { SessionList } from './session-list';
import { AccountInput } from '../../account-input';
import { AccountHeading } from '../../account-heading';

type Account = {
  alias: string;
  emailVerified: boolean;
  phone: { verified: boolean; masked: string | null };
  access: string;
  twoFactorEnabled: boolean;
  recoveryRequired: boolean;
};

const errors: Record<string, string> = {
  OTP_COOLDOWN: 'Tunggu satu menit sebelum meminta kode baru.',
  OTP_DELIVERY_UNCERTAIN: 'Status pengiriman belum pasti. Tunggu satu menit sebelum meminta kode baru.',
  OTP_DELIVERY_FAILED: 'Kode belum bisa dikirim. Coba lagi setelah satu menit.',
  INVALID_OTP: 'Kode salah, sudah dipakai, atau kedaluwarsa.',
  PHONE_UNAVAILABLE: 'Nomor ini belum bisa digunakan.',
  REAUTH_REQUIRED: 'Kata sandi tidak cocok.',
  INVALID_PHONE: 'Masukkan nomor WhatsApp Indonesia yang valid.',
  EMAIL_UNAVAILABLE: 'Alamat email ini belum bisa digunakan.',
};

export default function SecurityPage() {
  const [account, setAccount] = useState<Account | null>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [challengeId, setChallengeId] = useState<string>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/v1/me', { signal: abort.signal, cache: 'no-store' })
      .then(async response => {
        if (response.status === 401) { setAccount(null); return; }
        if (!response.ok) throw new Error();
        setAccount(await response.json());
      })
      .catch(() => { if (!abort.signal.aborted) setError('Layanan akun belum bisa diakses.'); });
    return () => abort.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (action === 'phone/verify' && challengeId) data.challengeId = challengeId;
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (action === 'phone/challenge') headers.set('Idempotency-Key', crypto.randomUUID());
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/v1/me/' + action, { method: 'POST', headers, body: JSON.stringify(data) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(errors[result.code] ?? 'Permintaan belum berhasil. Coba lagi.');
        return;
      }
      if (action === 'phone/challenge') {
        setChallengeId(result.challengeId);
        setNotice('Kode dikirim lewat WhatsApp.');
      } else if (action === 'phone/verify') {
        setChallengeId(undefined);
        setAccount(current => current && { ...current, phone: result.phone, access: current.emailVerified ? 'L2' : 'GUEST' });
        setNotice('Nomor WhatsApp terverifikasi.');
      } else {
        setNotice('Buka tautan yang dikirim ke alamat email baru.');
      }
    } catch {
      setError('Koneksi terputus. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    try {
      const response = await fetch('/api/auth/sign-out', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      });
      if (!response.ok) throw new Error();
      window.location.replace('/masuk');
    } catch {
      setError('Sesi belum bisa ditutup. Coba lagi.');
    }
  }

  return (
    <div className="security-page">
      <div className="security-titlebar">
        <AccountHeading title="Keamanan akun" icon={ShieldCheck}>Kelola kontak, sesi aktif, dan cara kamu masuk.</AccountHeading>
        {account && !account.recoveryRequired && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/dashboard">Laporan saya</Link></Button>
            <Button variant="outline" onClick={() => void signOut()}><LogOut aria-hidden="true" /> Keluar</Button>
          </div>
        )}
      </div>
      {error && <p role="alert" className="account-notice">{error}</p>}
      {notice && <p role="status" className="account-notice">{notice}</p>}
      {account === undefined && !error && <p role="status" className="account-notice account-loading">Memuat sesi…</p>}
      {account === null && <Button asChild><Link href="/masuk">Masuk untuk membuka akun</Link></Button>}
      {account?.recoveryRequired && (
        <>
          <p className="mb-5">Daftarkan kembali aplikasi autentikator untuk memulihkan akses.</p>
          <MfaForm enrollment />
        </>
      )}
      {account && !account.recoveryRequired && (
        <>
          <dl className="security-summary">
            <div><dt>Alias</dt><dd>{account.alias}</dd></div>
            <div><dt>Email</dt><dd>{account.emailVerified ? <><CircleCheck size={16} aria-hidden="true" /> Terverifikasi</> : 'Belum terverifikasi'}</dd></div>
            <div><dt>WhatsApp</dt><dd>{account.phone.verified ? <><CircleCheck size={16} aria-label="Terverifikasi" /> {account.phone.masked}</> : 'Belum terverifikasi'}</dd></div>
          </dl>
          <div className="security-grid">
            <section aria-labelledby="phone-title" className="security-panel space-y-4">
              <h2 id="phone-title"><MessageCircle size={20} aria-hidden="true" /> Verifikasi WhatsApp</h2>
              <p className="security-panel-intro">
                {account.phone.verified ? 'Masukkan nomor baru untuk mengganti nomor WhatsApp.' : 'Minta kode verifikasi untuk menautkan nomor WhatsApp.'}
              </p>
              <form className="space-y-3" onSubmit={event => void submit(event, 'phone/challenge')}>
                <AccountInput label="Nomor WhatsApp" id="phone" name="phone" type="tel" autoComplete="tel" maxLength={32} required />
                <Button disabled={pending} type="submit">{challengeId ? 'Kirim ulang kode' : 'Kirim kode'}</Button>
              </form>
              {challengeId && (
                <form className="space-y-3" onSubmit={event => void submit(event, 'phone/verify')}>
                  <AccountInput label="Kode verifikasi" id="otp" name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required />
                  <Button disabled={pending} type="submit">Verifikasi nomor</Button>
                </form>
              )}
            </section>
            <section aria-labelledby="email-title" className="security-panel space-y-4">
              <h2 id="email-title"><Mail size={20} aria-hidden="true" /> Ganti email</h2>
              <p className="security-panel-intro">Konfirmasi perubahan dari alamat email baru.</p>
              <form className="space-y-3" onSubmit={event => void submit(event, 'email/change')}>
                <AccountInput label="Email baru" id="new-email" name="email" type="email" maxLength={254} required />
                <AccountInput label="Kata sandi saat ini" id="current-password" name="password" type="password" autoComplete="current-password" maxLength={128} required />
                <Button disabled={pending} type="submit">Kirim tautan konfirmasi</Button>
              </form>
            </section>
            <SessionList />
            <MfaForm enrollment enabled={account.twoFactorEnabled} />
          </div>
        </>
      )}
    </div>
  );
}
