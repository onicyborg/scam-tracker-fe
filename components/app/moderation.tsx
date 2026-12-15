'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Ban, Eye, EyeOff, Flag, Gavel, KeyRound, ListChecks, Search, ShieldAlert, Users } from 'lucide-react';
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

export function Moderation({ superAdmin }: { superAdmin: boolean }) {
  const [tab, setTab] = useState<'antrean' | 'ringkasan' | 'pengguna'>('antrean');
  return <div className="space-y-5">
    <div className="st-tabs" role="tablist">
      {([['antrean', 'Antrean laporan konten', Flag], ['ringkasan', 'Ringkasan & audit', ListChecks], ['pengguna', 'Pengguna', Users]] as const).map(([id, label, Icon]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon className="size-4" />{label}</button>)}
    </div>
    {tab === 'antrean' && <Queue />}
    {tab === 'ringkasan' && <Overview />}
    {tab === 'pengguna' && <UserTools superAdmin={superAdmin} />}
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

type UserRow = Persona & { createdAt: string; suspended: string | null };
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
