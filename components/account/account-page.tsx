'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { subYears } from 'date-fns';
import { BadgeCheck, Check, Dices, Eye, EyeOff, KeyRound, LogOut, Mail, MessageCircle, Shield, UserRound, VenetianMask } from 'lucide-react';
import { sileo } from 'sileo';
import { Avatar, avatarPalette } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { PasswordInput } from '@/components/ui/password-input';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Me, PrivateProfile, SignedIn } from '@/lib/types';
import { cn } from '@/lib/utils';
import { MfaForm } from './mfa-form';
import { SessionList } from './session-list';
import { SlideIndicator } from '@/components/motion/slide-indicator';

type Tab = 'verifikasi' | 'persona' | 'keamanan';

export function AccountPage({ me }: { me: Me }) {
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? (me.recoveryRequired ? 'keamanan' : 'verifikasi');
  if (me.recoveryRequired) return <section className="st-card p-6"><h2 className="mb-2 text-lg font-semibold">Pulihkan autentikasi dua faktor</h2>
    <p className="mb-5 text-sm text-muted-foreground">Kamu masuk dengan kode pemulihan. Daftarkan aplikasi autentikator baru untuk memulihkan akses penuh.</p><MfaForm enrollment /></section>;
  const tabs: { id: Tab; label: string; icon: typeof Shield }[] = [
    { id: 'verifikasi', label: 'Verifikasi & data diri', icon: BadgeCheck },
    { id: 'persona', label: 'Persona publik', icon: VenetianMask },
    { id: 'keamanan', label: 'Keamanan', icon: Shield },
  ];
  return (
    <div className="space-y-5">
      <div className="st-tabs" role="tablist"><SlideIndicator />{tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={tab === id}
        onClick={() => router.replace('/akun?tab=' + id, { scroll: false })}><Icon className="size-4" />{label}</button>)}</div>
      {tab === 'verifikasi' && <Verification me={me} onChange={() => router.refresh()} />}
      {tab === 'persona' && <PersonaEditor me={me} onChange={() => router.refresh()} />}
      {tab === 'keamanan' && <Security me={me} />}
    </div>
  );
}

function Step({ done, title, children, n }: { done: boolean; title: string; children: ReactNode; n: number }) {
  return <section className={cn('st-card p-5', done && 'border-primary/40')}>
    <h2 className="flex items-center gap-3 font-semibold"><span className={cn('grid size-8 place-items-center rounded-full border text-sm', done ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}>
      {done ? <Check className="size-4" /> : n}</span>{title}{done && <span className="st-chip ml-auto" data-tone="primary">Selesai</span>}</h2>
    <div className="mt-4 pl-11">{children}</div>
  </section>;
}

function Verification({ me, onChange }: { me: SignedIn; onChange(): void }) {
  const done = [me.checklist.email, me.checklist.phone, me.checklist.profile].filter(Boolean).length;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Step n={1} done={me.checklist.email} title="Email"><p className="text-sm text-muted-foreground">{me.email} · terverifikasi saat mendaftar.</p></Step>
        <Step n={2} done={me.checklist.phone} title="Nomor WhatsApp"><PhoneForm me={me} onChange={onChange} /></Step>
        <Step n={3} done={me.checklist.profile} title="Data diri"><ProfileForm profile={me.profile} onChange={onChange} /></Step>
      </div>
      <aside className="space-y-4">
        <section className="st-card p-5">
          <p className="text-sm text-muted-foreground">Progres verifikasi</p>
          <p className="mt-1 text-3xl font-semibold">{done}/3</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: (done / 3 * 100) + '%' }} /></div>
          <p className="mt-3 text-sm">{me.level === 'VERIFIED' ? 'Kamu terverifikasi penuh: bisa membuat laporan, mengusulkan informasi di canvas, dan mengekspor PDF.' : 'Setelah lengkap kamu bisa membuat laporan, mengusulkan informasi di canvas, dan mengekspor PDF. Diskusi sudah bisa kamu ikuti sekarang.'}</p>
        </section>
        <section className="st-card p-5 text-sm">
          <h3 className="flex items-center gap-2 font-semibold"><EyeOff className="size-4 text-primary" /> Kenapa data diri diminta?</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">Agar setiap laporan dan informasi bisa dipertanggungjawabkan. Data diri disimpan terenkripsi, tidak pernah tampil ke publik, dan hanya dapat dibuka Super Admin dengan alasan yang tercatat, misalnya permintaan aparat atau kasus pencemaran nama baik.</p>
        </section>
      </aside>
    </div>
  );
}

function PhoneForm({ me, onChange }: { me: SignedIn; onChange(): void }) {
  const [challengeId, setChallengeId] = useState<string>();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function request(event: FormEvent) {
    event.preventDefault(); setPending(true); setError('');
    try { const r = await api<{ challengeId: string }>('/me/phone/challenge', { body: { phone }, headers: { 'Idempotency-Key': crypto.randomUUID() } }); setChallengeId(r.challengeId); sileo.success({ title: 'Kode dikirim lewat WhatsApp' }); }
    catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  async function verify(event: FormEvent) {
    event.preventDefault(); setPending(true); setError('');
    try { await api('/me/phone/verify', { body: { challengeId, otp } }); setChallengeId(undefined); setOtp(''); setPhone(''); sileo.success({ title: 'Nomor WhatsApp terverifikasi' }); onChange(); }
    catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  return <div className="space-y-3 text-sm">
    {me.phone.verified && <p className="text-muted-foreground">Terverifikasi: <span className="font-mono text-foreground">{me.phone.masked}</span>. Masukkan nomor baru jika ingin mengganti.</p>}
    <form onSubmit={request} className="flex flex-col gap-2 sm:flex-row">
      <label htmlFor="phone" className="sr-only">Nomor WhatsApp</label>
      <input id="phone" className="st-input sm:max-w-64" type="tel" autoComplete="tel" placeholder="08xx xxxx xxxx" required maxLength={32} value={phone} onChange={e => setPhone(e.target.value)} />
      <Button type="submit" variant={challengeId ? 'outline' : 'default'} disabled={pending} className="h-11"><MessageCircle className="size-4" /> {challengeId ? 'Kirim ulang' : 'Kirim kode'}</Button>
    </form>
    {challengeId && <form onSubmit={verify} className="flex flex-col gap-2 sm:flex-row">
      <label htmlFor="otp" className="sr-only">Kode 6 digit</label>
      <input id="otp" className="st-input font-mono tracking-[0.3em] sm:max-w-40" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required placeholder="000000" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} />
      <Button type="submit" disabled={pending} className="h-11">Verifikasi</Button>
    </form>}
    {error && <p role="alert" className="st-error">{error}</p>}
  </div>;
}

function ProfileForm({ profile, onChange }: { profile: PrivateProfile | null; onChange(): void }) {
  const [editing, setEditing] = useState(!profile);
  const [form, setForm] = useState({ fullName: profile?.fullName ?? '', birthDate: profile?.birthDate ?? '', gender: profile?.gender ?? '', city: profile?.city ?? '', occupation: profile?.occupation ?? '', about: profile?.about ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const set = (key: keyof typeof form, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
    // A server error belongs to the value that was sent; editing the field clears it.
    setErrors(current => key in current ? Object.fromEntries(Object.entries(current).filter(([k]) => k !== key)) : current);
  };
  async function save(event: FormEvent) {
    event.preventDefault(); setPending(true); setErrors({});
    try { await api('/me/profile', { method: 'PUT', body: { ...form, city: form.city || null, occupation: form.occupation || null, about: form.about || null } });
      sileo.success({ title: 'Data diri tersimpan' }); setEditing(false); onChange(); }
    catch (cause) { setErrors(cause instanceof ApiError && Object.keys(cause.fieldErrors).length ? cause.fieldErrors : { form: errorMessage(cause) }); }
    finally { setPending(false); }
  }
  if (!editing && profile) return <div className="space-y-3 text-sm">
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {[['Nama lengkap', profile.fullName], ['Tanggal lahir', profile.birthDate], ['Gender', profile.gender === 'MALE' ? 'Laki-laki' : 'Perempuan'], ['Kota', profile.city ?? '-'], ['Pekerjaan', profile.occupation ?? '-']].map(([k, v]) =>
        <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
    </dl>
    <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Ubah data diri</Button>
  </div>;
  return <form onSubmit={save} className="grid gap-4 text-sm sm:grid-cols-2">
    <div className="st-field sm:col-span-2"><label htmlFor="fullName">Nama lengkap sesuai identitas</label>
      <input id="fullName" className="st-input" autoComplete="name" required maxLength={100} value={form.fullName} aria-invalid={!!errors.fullName} onChange={e => set('fullName', e.target.value)} />
      {errors.fullName && <p className="st-error">{errors.fullName}</p>}</div>
    <div className="st-field"><label htmlFor="birthDate">Tanggal lahir</label>
      <DatePicker id="birthDate" required value={form.birthDate} invalid={!!errors.birthDate} onChange={value => set('birthDate', value)}
        max={subYears(new Date(), 13)} min={subYears(new Date(), 110)} yearNavigation placeholder="Pilih tanggal lahir" />
      {errors.birthDate && <p className="st-error">{errors.birthDate}</p>}</div>
    <fieldset className="st-field"><legend className="st-label mb-1.5">Gender</legend>
      <div className="flex gap-2">{([['MALE', 'Laki-laki'], ['FEMALE', 'Perempuan']] as const).map(([value, label]) =>
        <label key={value} className={cn('flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border px-3', form.gender === value && 'border-primary bg-accent')}>
          <input type="radio" name="gender" className="sr-only" required checked={form.gender === value} onChange={() => set('gender', value)} />{label}</label>)}</div>
      {errors.gender && <p className="st-error">{errors.gender}</p>}</fieldset>
    <div className="st-field"><label htmlFor="city">Kota domisili (opsional)</label><input id="city" className="st-input" maxLength={80} value={form.city} onChange={e => set('city', e.target.value)} /></div>
    <div className="st-field"><label htmlFor="occupation">Pekerjaan (opsional)</label><input id="occupation" className="st-input" maxLength={80} value={form.occupation} onChange={e => set('occupation', e.target.value)} /></div>
    <div className="st-field sm:col-span-2"><label htmlFor="about">Keterangan lain (opsional)</label><textarea id="about" className="st-textarea !min-h-20" maxLength={300} value={form.about} onChange={e => set('about', e.target.value)} /></div>
    {errors.form && <p role="alert" className="st-error sm:col-span-2">{errors.form}</p>}
    <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan data diri'}</Button>{profile && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Batal</Button>}</div>
  </form>;
}

function PersonaEditor({ me, onChange }: { me: SignedIn; onChange(): void }) {
  const [alias, setAlias] = useState(me.persona.alias);
  const [seed, setSeed] = useState(me.persona.avatarSeed);
  const [color, setColor] = useState(me.persona.avatarColor);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const shuffle = () => setSeed(Math.random().toString(36).slice(2, 12).replace(/[^a-z0-9]/g, 'x').padEnd(8, 'a'));
  async function save(event: FormEvent) {
    event.preventDefault(); setPending(true); setError('');
    try { await api('/me/persona', { method: 'PATCH', body: { alias: alias.toLowerCase(), avatarSeed: seed, avatarColor: color } }); sileo.success({ title: 'Persona diperbarui' }); onChange(); }
    catch (cause) { setError(cause instanceof ApiError && cause.fieldErrors.alias ? cause.fieldErrors.alias : errorMessage(cause)); }
    finally { setPending(false); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <form onSubmit={save} className="st-card space-y-5 p-5">
        <div className="st-field"><label htmlFor="alias">Alias publik</label>
          <div className="flex items-center"><span className="grid h-11 place-items-center rounded-l-lg border border-r-0 bg-muted px-3 text-muted-foreground">@</span>
            <input id="alias" className="st-input !rounded-l-none" value={alias} maxLength={30} pattern="[a-z0-9][a-z0-9_\-]{2,29}" aria-invalid={!!error} onChange={e => { setAlias(e.target.value.toLowerCase()); setError(''); }} /></div>
          <p className="st-hint">3–30 karakter: huruf kecil, angka, tanda minus, atau garis bawah. Jangan gunakan nama asli.</p></div>
        <div className="st-field"><span className="st-label">Pola avatar</span>
          <div className="flex items-center gap-3"><Avatar persona={{ alias, avatarSeed: seed, avatarColor: color }} size={64} className="rounded-xl" />
            <Button type="button" variant="outline" onClick={shuffle}><Dices className="size-4" /> Acak pola</Button></div></div>
        <fieldset className="st-field"><legend className="st-label mb-1.5">Warna</legend>
          <div className="flex flex-wrap gap-2">{Object.entries(avatarPalette).map(([name, [fg, bg]]) => <label key={name} className={cn('grid size-10 cursor-pointer place-items-center rounded-lg border-2', color === name ? 'border-foreground' : 'border-transparent')} style={{ background: bg }} title={name}>
            <input type="radio" name="color" className="sr-only" checked={color === name} onChange={() => setColor(name)} /><span className="size-4 rounded" style={{ background: fg }} /><span className="sr-only">{name}</span></label>)}</div></fieldset>
        {error && <p role="alert" className="st-error">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan persona'}</Button>
      </form>
      <aside className="st-card space-y-4 p-5 text-sm">
        <h3 className="font-semibold">Yang dilihat orang lain</h3>
        <div className="flex items-center gap-3 rounded-xl border bg-background/50 p-3"><Avatar persona={{ alias, avatarSeed: seed, avatarColor: color }} size={44} />
          <div><p className="font-semibold">@{alias}</p><p className="text-xs text-muted-foreground">Pelapor · 2 menit lalu</p></div></div>
        <ul className="space-y-2 text-muted-foreground">
          <li className="flex gap-2"><Eye className="size-4 shrink-0 text-primary" />Alias, avatar, laporan, informasi, dan pesanmu.</li>
          <li className="flex gap-2"><EyeOff className="size-4 shrink-0 text-primary" />Tidak pernah: nama asli, email, nomor WhatsApp, tanggal lahir.</li>
        </ul>
      </aside>
    </div>
  );
}

function Security({ me }: { me: SignedIn }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError('');
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api('/me/email/change', { body: { email: data.get('newEmail'), password: data.get('password') } });
      sileo.success({ title: 'Tautan konfirmasi dikirim ke email baru' });
      form.reset();
    }
    catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  async function signOut() {
    await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => undefined);
    window.location.replace('/');
  }
  return (
    <div className="security-grid">
      <section className="security-panel space-y-3">
        <h2><Mail size={20} aria-hidden="true" /> Ganti email</h2>
        <p className="security-panel-intro">Email saat ini: {me.email}. Konfirmasi dari alamat email baru.</p>
        <form className="space-y-3" onSubmit={changeEmail}>
          <div className="st-field"><label htmlFor="new-email">Email baru</label><input id="new-email" name="newEmail" type="email" className="st-input" required maxLength={254}
            autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore spellCheck={false} /></div>
          <div className="st-field"><label htmlFor="current-password">Kata sandi saat ini</label><PasswordInput id="current-password" name="password" className="st-input" autoComplete="current-password" required maxLength={128} /></div>
          {error && <p role="alert" className="st-error">{error}</p>}
          <Button type="submit" disabled={pending}><KeyRound className="size-4" /> Kirim tautan konfirmasi</Button>
        </form>
      </section>
      <SessionList />
      <MfaForm enrollment enabled={me.twoFactorEnabled} />
      <section className="security-panel space-y-3">
        <h2><UserRound size={20} aria-hidden="true" /> Sesi ini</h2>
        {me.pendingStaffRole && <p className="text-sm text-warning">Akunmu memiliki peran {me.pendingStaffRole}. Aktifkan autentikasi dua faktor untuk membuka akses moderasi.</p>}
        <Button variant="outline" onClick={() => void signOut()}><LogOut className="size-4" /> Keluar dari akun</Button>
      </section>
    </div>
  );
}
