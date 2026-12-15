'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Ban, Crown, Eye, EyeOff, Flag, Gavel, KeyRound, ListChecks, Search, ShieldAlert, ShieldCheck, ShieldOff, UserCog, UserPlus, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sileo } from 'sileo';
import { Avatar } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { PasswordInput } from '@/components/ui/password-input';
import { api, errorMessage, useApi } from '@/lib/api';
import { formatTime, relative } from '@/lib/format';
import type { Persona, PrivateProfile } from '@/lib/types';

type FlagRow = { id: string; kind: 'ABUSE' | 'DISPUTE'; targetType: string; targetId: string; reason: string; status: string; resolution: string | null; createdAt: string;
  reporter: Persona; target: { code: string; preview: string; hidden: boolean; author: Persona } | null };
type Summary = { openFlags: number; disputes: number; reportsToday: number; hiddenReports: number; pendingScans: number; suspended: number;
  audit: { id: string; action: string; targetType: string; targetId: string; reason: string | null; createdAt: string; actor: Persona }[] };
const targetLabel: Record<string, string> = { REPORT: 'Laporan', MESSAGE: 'Pesan diskusi', INTEL: 'Informasi canvas' };

type Tab = 'antrean' | 'ringkasan' | 'pengguna' | 'staf';
export function Moderation({ superAdmin, selfId }: { superAdmin: boolean; selfId: string }) {
  const [tab, setTab] = useState<Tab>('antrean');
  const tabs: [Tab, string, typeof Flag][] = [['antrean', 'Antrean laporan konten', Flag], ['ringkasan', 'Ringkasan & audit', ListChecks], ['pengguna', 'Pengguna', Users]];
  if (superAdmin) tabs.push(['staf', 'Kelola staf', UserCog]);
  return <div className="space-y-5">
    <div className="st-tabs" role="tablist">
      {tabs.map(([id, label, Icon]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon className="size-4" />{label}</button>)}
    </div>
    {tab === 'antrean' && <Queue />}
    {tab === 'ringkasan' && <Overview />}
    {tab === 'pengguna' && <UserTools superAdmin={superAdmin} />}
    {tab === 'staf' && superAdmin && <StaffTools selfId={selfId} />}
  </div>;
}

function Queue() {
  const [status, setStatus] = useState('OPEN');
  const { data, error, reload } = useApi<{ items: FlagRow[] }>('/admin/flags?status=' + status);
  const [active, setActive] = useState<FlagRow>();
  return <div className="space-y-4">
    <div className="flex gap-2">{[['OPEN', 'Terbuka'], ['RESOLVED', 'Disembunyikan'], ['DISMISSED', 'Ditolak']].map(([value, label]) =>
      <Button key={value} size="sm" variant={status === value ? 'default' : 'outline'} onClick={() => setStatus(value)}>{label}</Button>)}</div>
    {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
    {data && !data.items.length && <p className="st-card p-6 text-center text-sm text-muted-foreground">Tidak ada laporan konten pada status ini.</p>}
    <ul className="space-y-3">{data?.items.map(row => <li key={row.id} className="st-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="st-chip" data-tone={row.kind === 'DISPUTE' ? 'warning' : 'danger'}>{row.kind === 'DISPUTE' ? 'Sanggahan' : 'Konten bermasalah'}</span>
        <span>{targetLabel[row.targetType]}</span>{row.target && <Link href={'/laporan/' + row.target.code} className="font-mono text-primary hover:underline">{row.target.code}</Link>}
        <span>· {relative(row.createdAt)} oleh @{row.reporter.alias}</span>
      </div>
      {row.target && <blockquote className="mt-3 border-l-2 border-primary/50 pl-3 text-sm">{row.target.preview}
        <span className="mt-1 block text-xs text-muted-foreground">Ditulis @{row.target.author.alias}{row.target.hidden ? ' · sudah disembunyikan' : ''}</span></blockquote>}
      <p className="mt-3 text-sm"><span className="text-muted-foreground">Alasan pelapor: </span>{row.reason}</p>
      {row.resolution && <p className="mt-2 text-sm text-muted-foreground">Keputusan: {row.resolution}</p>}
      {row.status === 'OPEN' && <Button size="sm" className="mt-3" onClick={() => setActive(row)}><Gavel className="size-4" /> Tinjau</Button>}
    </li>)}</ul>
    <ResolveDialog row={active} onClose={() => setActive(undefined)} onDone={() => { setActive(undefined); void reload(); }} />
  </div>;
}

function ResolveDialog({ row, onClose, onDone }: { row?: FlagRow; onClose(): void; onDone(): void }) {
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  async function decide(action: 'HIDE_TARGET' | 'DISMISS') {
    if (!row) return;
    setPending(true);
    try { await api(`/admin/flags/${row.id}/resolve`, { body: { action, note } }); sileo.success({ title: action === 'HIDE_TARGET' ? 'Konten disembunyikan' : 'Laporan konten ditolak' }); setNote(''); onDone(); }
    catch (cause) { sileo.error({ title: 'Gagal', description: errorMessage(cause) }); } finally { setPending(false); }
  }
  return <Dialog open={!!row} onOpenChange={open => { if (!open) onClose(); }} title="Putuskan laporan konten" description="Keputusan tercatat di audit dan dikirim ke pelapor serta penulis konten.">
    <form className="space-y-4" onSubmit={(event: FormEvent) => event.preventDefault()}>
      <div className="st-field"><label htmlFor="resolve-note">Alasan keputusan</label><textarea id="resolve-note" className="st-textarea" minLength={5} maxLength={1000} required value={note} onChange={e => setNote(e.target.value)} /></div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={pending || note.trim().length < 5} onClick={() => void decide('DISMISS')}><Eye className="size-4" /> Tetap tayang</Button>
        <Button type="button" variant="destructive" disabled={pending || note.trim().length < 5} onClick={() => void decide('HIDE_TARGET')}><EyeOff className="size-4" /> Sembunyikan konten</Button>
      </div>
    </form>
  </Dialog>;
}

function Overview() {
  const { data, error } = useApi<Summary>('/admin/summary');
  if (error) return <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p>;
  if (!data) return <div className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />;
  const cards = [['Laporan konten terbuka', data.openFlags], ['Sanggahan terbuka', data.disputes], ['Laporan 24 jam', data.reportsToday],
    ['Laporan disembunyikan', data.hiddenReports], ['Berkas menunggu pindai', data.pendingScans], ['Akun dibatasi', data.suspended]] as const;
  return <div className="space-y-5">
    <dl className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">{cards.map(([label, value]) => <div key={label} className="st-card p-4"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
    <section className="st-card overflow-hidden"><h2 className="border-b px-4 py-3 font-semibold">Audit terbaru</h2>
      <ul className="divide-y text-sm">{data.audit.map(row => <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <span className="font-mono text-xs text-primary">{row.action}</span><span className="text-muted-foreground">{row.targetType}</span>
        <span>@{row.actor.alias}</span>{row.reason && <span className="text-muted-foreground">“{row.reason}”</span>}<span className="ml-auto text-xs text-muted-foreground">{formatTime(row.createdAt)}</span>
      </li>)}</ul></section>
  </div>;
}

type StaffRole = 'MODERATOR' | 'SUPER_ADMIN';
type UserRow = Persona & { createdAt: string; suspended: string | null; role: StaffRole | null };
function UserTools({ superAdmin }: { superAdmin: boolean }) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserRow[]>();
  const [suspend, setSuspend] = useState<UserRow>();
  const [identity, setIdentity] = useState<UserRow>();
  async function search(event?: FormEvent) {
    event?.preventDefault();
    try { setUsers((await api<{ items: UserRow[] }>('/admin/users?alias=' + encodeURIComponent(query))).items); } catch (cause) { sileo.error({ title: errorMessage(cause) }); }
  }
  return <div className="space-y-4">
    <form onSubmit={search} className="flex gap-2"><label htmlFor="alias-search" className="sr-only">Cari alias</label>
      <input id="alias-search" className="st-input max-w-sm" placeholder="Awal alias, minimal 2 huruf" minLength={2} required value={query} onChange={e => setQuery(e.target.value)} />
      <Button type="submit" className="h-11"><Search className="size-4" /> Cari</Button></form>
    <ul className="st-card divide-y">{users?.map(user => <li key={user.publicId} className="flex flex-wrap items-center gap-3 p-4">
      <Avatar persona={user} size={36} /><span className="min-w-0 flex-1"><Link className="font-medium hover:underline" href={'/profil/' + user.publicId}>@{user.alias}</Link>
        {user.role && <RoleChip role={user.role} className="ml-2" />}
        <span className="block text-xs text-muted-foreground">Bergabung {relative(user.createdAt)}{user.suspended ? ' · Dibatasi: ' + user.suspended : ''}</span></span>
      <Button size="sm" variant="outline" onClick={() => setSuspend(user)}><Ban className="size-4" /> {user.suspended ? 'Ubah pembatasan' : 'Batasi'}</Button>
      {superAdmin && <Button size="sm" variant="outline" onClick={() => setIdentity(user)}><KeyRound className="size-4" /> Buka identitas</Button>}
    </li>)}{users && !users.length && <li className="p-4 text-sm text-muted-foreground">Tidak ada alias yang cocok.</li>}</ul>
    <SuspendDialog user={suspend} onClose={() => setSuspend(undefined)} onDone={() => { setSuspend(undefined); void search(); }} />
    <IdentityDialog user={identity} onClose={() => setIdentity(undefined)} />
  </div>;
}

function SuspendDialog({ user, onClose, onDone }: { user?: UserRow; onClose(): void; onDone(): void }) {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('7');
  async function submit(lift: boolean) {
    if (!user) return;
    try { await api(`/admin/users/${user.publicId}/suspension`, { body: { lift, reason, days: days ? Number(days) : null } }); sileo.success({ title: lift ? 'Pembatasan dicabut' : 'Akun dibatasi' }); setReason(''); onDone(); }
    catch (cause) { sileo.error({ title: 'Gagal', description: errorMessage(cause) }); }
  }
  return <Dialog open={!!user} onOpenChange={open => { if (!open) onClose(); }} title={'Pembatasan @' + (user?.alias ?? '')} description="Akun yang dibatasi tetap bisa membaca, tetapi tidak bisa menulis, melapor, atau mengusulkan.">
    <div className="space-y-4">
      <div className="st-field"><label htmlFor="sus-reason">Alasan</label><textarea id="sus-reason" className="st-textarea" value={reason} onChange={e => setReason(e.target.value)} /></div>
      <div className="st-field"><label htmlFor="sus-days">Durasi (hari, kosongkan untuk tanpa batas)</label><input id="sus-days" className="st-input" inputMode="numeric" value={days} onChange={e => setDays(e.target.value.replace(/\D/g, ''))} /></div>
      <div className="flex flex-wrap justify-end gap-2">
        {user?.suspended && <Button variant="outline" disabled={reason.trim().length < 5} onClick={() => void submit(true)}>Cabut pembatasan</Button>}
        <Button variant="destructive" disabled={reason.trim().length < 5} onClick={() => void submit(false)}><ShieldAlert className="size-4" /> Batasi akun</Button>
      </div>
    </div>
  </Dialog>;
}

function IdentityDialog({ user, onClose }: { user?: UserRow; onClose(): void }) {
  const [result, setResult] = useState<{ email: string; phone: string | null; profile: PrivateProfile | null }>();
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { setResult(await api(`/admin/identity/${user!.publicId}/access`, { body: data })); } catch (cause) { setError(errorMessage(cause)); }
  }
  return <Dialog open={!!user} onOpenChange={open => { if (!open) { setResult(undefined); onClose(); } }} title={'Buka identitas @' + (user?.alias ?? '')}
    description="Hanya untuk proses hukum atau investigasi penyalahgunaan. Setiap akses tercatat dengan tujuan dan waktunya.">
    {result ? <dl className="space-y-2 text-sm">
      {[['Email', result.email], ['WhatsApp', result.phone ?? '-'], ['Nama lengkap', result.profile?.fullName ?? '-'], ['Tanggal lahir', result.profile?.birthDate ?? '-'],
        ['Gender', result.profile ? (result.profile.gender === 'MALE' ? 'Laki-laki' : 'Perempuan') : '-'], ['Kota', result.profile?.city ?? '-']].map(([k, v]) =>
        <div key={k} className="grid grid-cols-[120px_1fr] gap-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all font-medium">{v}</dd></div>)}
    </dl> : <form onSubmit={submit} className="space-y-3">
      <div className="st-field"><label htmlFor="purpose">Tujuan</label><select id="purpose" name="purpose" className="st-select" required>
        <option value="DEFAMATION_CASE">Kasus pencemaran nama baik</option><option value="LAW_ENFORCEMENT_REQUEST">Permintaan aparat penegak hukum</option>
        <option value="ABUSE_INVESTIGATION">Investigasi penyalahgunaan</option><option value="ACCOUNT_RECOVERY">Pemulihan akun</option></select></div>
      <div className="st-field"><label htmlFor="detail">Konteks (nomor surat, kasus, dsb.)</label><textarea id="detail" name="detail" className="st-textarea !min-h-20" required minLength={10} maxLength={500} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="st-field"><label htmlFor="re-password">Kata sandimu</label><PasswordInput id="re-password" name="password" className="st-input" required autoComplete="current-password" /></div>
        <div className="st-field"><label htmlFor="re-totp">Kode autentikator</label><input id="re-totp" name="totp" className="st-input" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" /></div>
      </div>
      {error && <p role="alert" className="st-error">{error}</p>}
      <Button type="submit" variant="destructive" className="w-full"><KeyRound className="size-4" /> Buka identitas</Button>
    </form>}
  </Dialog>;
}

const roleInfo: Record<StaffRole | 'NONE', { label: string; description: string; Icon: typeof Crown }> = {
  MODERATOR: { label: 'Moderator', description: 'Menangani antrean laporan konten, sanggahan, menyembunyikan konten, dan membatasi akun.', Icon: ShieldCheck },
  SUPER_ADMIN: { label: 'Super Admin', description: 'Semua hak Moderator, ditambah membuka identitas dan mengelola peran staf.', Icon: Crown },
  NONE: { label: 'Tanpa peran staf', description: 'Kembali menjadi pengguna biasa. Menu Moderasi langsung hilang dari akunnya.', Icon: ShieldOff },
};

function RoleChip({ role, className }: { role: StaffRole; className?: string }) {
  const { label, Icon } = roleInfo[role];
  return <span className={cn('st-chip align-middle', className)} data-tone={role === 'SUPER_ADMIN' ? 'warning' : 'primary'}><Icon className="size-3" aria-hidden="true" />{label}</span>;
}

type StaffRow = Persona & { role: StaffRole; mfa: boolean };
type RoleTarget = Persona & { role: StaffRole | null };

function StaffTools({ selfId }: { selfId: string }) {
  const { data, error, reload } = useApi<{ items: StaffRow[] }>('/admin/staff');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserRow[]>();
  const [target, setTarget] = useState<RoleTarget>();
  async function search(event?: FormEvent) {
    event?.preventDefault();
    try { setResults((await api<{ items: UserRow[] }>('/admin/users?alias=' + encodeURIComponent(query))).items); } catch (cause) { sileo.error({ title: errorMessage(cause) }); }
  }
  const counts = { SUPER_ADMIN: data?.items.filter(i => i.role === 'SUPER_ADMIN').length ?? 0, MODERATOR: data?.items.filter(i => i.role === 'MODERATOR').length ?? 0 };
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
    <section className="st-card overflow-hidden" aria-labelledby="staff-heading">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <h2 id="staff-heading" className="font-semibold">Staf aktif</h2>
        {data && <span className="ml-auto text-xs text-muted-foreground">{counts.SUPER_ADMIN} Super Admin · {counts.MODERATOR} Moderator</span>}
      </div>
      {error ? <p role="alert" className="p-4 text-sm text-destructive">{errorMessage(error)}</p> : null}
      {!data && !error && <div className="m-4 h-24 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />}
      <ul className="divide-y">{data?.items.map(row => {
        const self = row.publicId === selfId;
        return <li key={row.publicId} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <Avatar persona={row} size={36} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2"><Link className="font-medium hover:underline" href={'/profil/' + row.publicId}>@{row.alias}</Link>
              {self && <span className="text-xs text-muted-foreground">(kamu)</span>}</span>
            <span className="mt-1 flex flex-wrap gap-1.5"><RoleChip role={row.role} />
              {row.mfa ? <span className="st-chip">2FA aktif</span> : <span className="st-chip" data-tone="danger">Menunggu 2FA</span>}</span>
          </span>
          {self ? <span className="text-xs text-muted-foreground">Diubah oleh Super Admin lain</span>
            : <Button size="sm" variant="outline" onClick={() => setTarget(row)}><UserCog className="size-4" /> Ubah peran</Button>}
        </li>;
      })}</ul>
    </section>

    <section className="st-card space-y-4 p-4" aria-labelledby="add-staff-heading">
      <div>
        <h2 id="add-staff-heading" className="flex items-center gap-2 font-semibold"><UserPlus className="size-4 text-primary" /> Tambah staf</h2>
        <p className="mt-1 text-sm text-muted-foreground">Cari alias pengguna. Peran staf baru aktif setelah akunnya menyalakan autentikasi dua faktor.</p>
      </div>
      <form onSubmit={search} className="flex gap-2"><label htmlFor="staff-search" className="sr-only">Cari alias</label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input id="staff-search" type="search" className="st-input pl-10" placeholder="Awal alias, minimal 2 huruf" minLength={2} required value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <Button type="submit" className="h-11">Cari</Button></form>
      {results && <ul className="divide-y rounded-lg border">{results.map(user => {
        const self = user.publicId === selfId;
        return <li key={user.publicId} className="flex items-center gap-3 p-3">
          <Avatar persona={user} size={32} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">@{user.alias}{user.role && <RoleChip role={user.role} className="ml-2" />}</span>
          <Button size="sm" variant={user.role ? 'outline' : 'default'} disabled={self} onClick={() => setTarget(user)}>{user.role ? 'Ubah' : 'Jadikan staf'}</Button>
        </li>;
      })}{!results.length && <li className="p-3 text-sm text-muted-foreground">Tidak ada alias yang cocok.</li>}</ul>}
    </section>

    <RoleDialog target={target} onClose={() => setTarget(undefined)} onDone={() => { setTarget(undefined); void reload(); if (results) void search(); }} />
  </div>;
}

function RoleDialog({ target, onClose, onDone }: { target?: RoleTarget; onClose(): void; onDone(): void }) {
  const [choice, setChoice] = useState<StaffRole | 'NONE'>('MODERATOR');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState<RoleTarget>();
  // Start each opened dialog from a sensible choice: promote newcomers, otherwise the current role.
  if (target && target !== shown) { setShown(target); setChoice(target.role ?? 'MODERATOR'); setError(''); }
  const current = target?.role ?? 'NONE';
  const options: (StaffRole | 'NONE')[] = target?.role ? ['MODERATOR', 'SUPER_ADMIN', 'NONE'] : ['MODERATOR', 'SUPER_ADMIN'];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    setError(''); setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ role: string; mfa: boolean }>('/admin/staff/' + target.publicId, { method: 'PUT', body: { role: choice, reason: form.get('reason'), password: form.get('password'), totp: form.get('totp') } });
      sileo.success({ title: choice === 'NONE' ? `Peran @${target.alias} dicabut` : `@${target.alias} sekarang ${roleInfo[choice].label}`,
        description: choice !== 'NONE' && !result.mfa ? 'Aktif setelah akunnya menyalakan autentikasi dua faktor.' : undefined });
      onDone();
    } catch (cause) { setError(errorMessage(cause)); } finally { setPending(false); }
  }
  return <Dialog open={!!target} onOpenChange={open => { if (!open) onClose(); }} title={'Peran @' + (target?.alias ?? '')}
    description="Perubahan peran tercatat di audit dan diberitahukan ke pengguna. Konfirmasi dengan kata sandi dan kode autentikatormu.">
    <form onSubmit={submit} className="space-y-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Pilih peran</legend>
        {options.map(option => {
          const { label, description, Icon } = roleInfo[option];
          return <label key={option} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
            choice === option && (option === 'NONE' ? 'border-destructive bg-destructive/10' : 'border-primary bg-primary/10'))}>
            <input type="radio" name="role" value={option} checked={choice === option} onChange={() => setChoice(option)} className="sr-only" />
            <Icon className={cn('mt-0.5 size-5 shrink-0', option === 'NONE' ? 'text-destructive' : option === 'SUPER_ADMIN' ? 'text-warning' : 'text-primary')} aria-hidden="true" />
            <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-semibold">{label}{option === current && <span className="text-xs font-normal text-muted-foreground">· saat ini</span>}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span></span>
          </label>;
        })}
      </fieldset>
      {choice === 'SUPER_ADMIN' && current !== 'SUPER_ADMIN' && <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
        Super Admin bisa membuka data pribadi pengguna dan mengubah peran staf lain. Berikan hanya kepada orang yang benar-benar dipercaya.</p>}
      <div className="st-field"><label htmlFor="role-reason">Alasan</label>
        <textarea id="role-reason" name="reason" className="st-textarea !min-h-20" required minLength={5} maxLength={300} placeholder="Contoh: relawan moderasi wilayah Jawa Barat" /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="st-field"><label htmlFor="role-password">Kata sandimu</label><PasswordInput id="role-password" name="password" className="st-input" required autoComplete="current-password" /></div>
        <div className="st-field"><label htmlFor="role-totp">Kode autentikator</label><input id="role-totp" name="totp" className="st-input font-mono tracking-[0.3em]" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" /></div>
      </div>
      {error && <p role="alert" className="st-error">{error}</p>}
      <Button type="submit" className="w-full" variant={choice === 'NONE' ? 'destructive' : 'default'} disabled={pending || choice === current}>
        {choice === 'NONE' ? <><ShieldOff className="size-4" /> Cabut peran staf</> : <><ShieldCheck className="size-4" /> Simpan peran</>}
      </Button>
    </form>
  </Dialog>;
}
