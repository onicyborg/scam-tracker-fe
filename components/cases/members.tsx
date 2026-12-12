'use client';

import { useState, type FormEvent } from 'react';
import { CaseMerges } from './merges';
import { caseRoles } from '@/contracts/cases-v1';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { caseError, roleLabels, runCase, type CaseDetail, type Member } from './api';

export function CaseMembers({ detail, refresh }: { detail: CaseDetail; refresh(): Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Member>();
  const [feedback, setFeedback] = useState<{ error?: boolean; message: string }>();
  const owner = detail.role === 'owner';
  const canInvite = owner || (detail.role === 'moderator' && detail.published);
  const path = '/' + detail.id + '/members';

  async function update(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      await refresh();
      setEditing(undefined);
      setFeedback({ message: done });
      return true;
    } catch (error) { setFeedback({ error: true, message: caseError(error) }); return false; }
    finally { setBusy(false); }
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (await update(() => runCase(path, 'POST', { alias: values.get('alias'), role: values.get('role') }),
      editing ? 'Peran anggota tersimpan.' : 'Undangan tersedia di daftar kasus pemilik alias.')) form.reset();
  }

  return <section className="mx-auto max-w-4xl space-y-4" aria-labelledby="case-members-title">
    <header>
      <h2 id="case-members-title" className="text-lg font-semibold">Anggota kasus</h2>
      <p className="text-sm text-muted-foreground">Keanggotaan kasus dan akses ke sumber dikelola secara terpisah.</p>
    </header>
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-sm text-destructive' : 'text-sm text-primary'}>
      {feedback.message}
    </p>}
    <CaseMerges detail={detail}/>
    {canInvite && <form key={editing?.id ?? 'invite'} onSubmit={invite} className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-40 flex-1 space-y-1.5">
        <Label htmlFor="member-alias">Alias anggota</Label>
        <Input id="member-alias" name="alias" required maxLength={40} defaultValue={editing?.alias} readOnly={!!editing} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="member-role">Peran anggota</Label>
        <NativeSelect id="member-role" name="role" defaultValue={editing?.role ?? 'editor'}>
          {caseRoles.filter(role => role !== 'owner' && (owner || role === 'editor') && (role !== 'moderator' || editing?.accepted)).map(role => <NativeSelectOption value={role} key={role}>{roleLabels[role]}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <Button disabled={busy} type="submit">{editing ? 'Simpan peran' : 'Undang anggota'}</Button>
      {editing && <Button type="button" variant="ghost" onClick={() => setEditing(undefined)}>Batal</Button>}
    </form>}
    {!!detail.requests?.length && <section className="space-y-2"><h3 className="font-semibold">Permintaan bergabung</h3>
      {detail.requests.map(request => <div key={request.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
        <strong className="mr-auto">{request.alias}</strong>
        {[true, false].map(approve => <Button key={String(approve)} disabled={busy} variant={approve ? 'default' : 'outline'}
          onClick={() => update(() => runCase('/' + detail.id + '/requests/' + request.id, 'POST', { approve }), 'Keputusan tersimpan.')}>{approve ? 'Setujui' : 'Tolak'}</Button>)}
      </div>)}</section>}
    <ul className="divide-y rounded-xl border bg-card">
      {detail.members.map(member => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div><p className="break-all font-medium">{member.alias}</p>
          <p className="text-sm text-muted-foreground">{roleLabels[member.role]}{member.isCreator ? ' · Pembuat kasus' : ''}
            {!member.accepted ? ' · Undangan menunggu' : ''}</p></div>
        {owner && member.role !== 'owner' && <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(member)} aria-label={'Ubah peran ' + member.alias}>Ubah peran</Button>
          <Button size="sm" variant="ghost" disabled={busy} aria-label={'Cabut akses ' + member.alias} onClick={() => {
            if (!window.confirm('Cabut akses kasus untuk ' + member.alias + '?')) return;
            void update(() => runCase(path + '/' + member.id, 'DELETE'), 'Akses anggota dicabut.');
          }}>Cabut akses</Button>
        </div>}
      </li>)}
    </ul>
  </section>;
}
