'use client';

import { useState, type FormEvent } from 'react';
import { usePhaseData } from '@/components/phase07/api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { caseError, runCase, type CaseDetail, type Snapshot } from './api';

export type CaseDocument = { version: number; canvasVersion: number; createdAt: string; content: { summary: string;
  findings: { id: string; label: string; status: string; sources: string[] }[]; chronology: { id: string; title: string; date: string | null }[] } };

export function DocumentView({ document }: { document: CaseDocument }) {
  return <article className="space-y-4 rounded-xl border bg-card p-5"><header><h2 className="text-xl font-semibold">Report resmi · Versi {document.version}</h2>
    <p className="text-sm text-muted-foreground">Canvas versi {document.canvasVersion} · {new Date(document.createdAt).toLocaleDateString('id-ID')}</p></header>
    <p className="whitespace-pre-wrap">{document.content.summary}</p>
    {document.content.chronology.length > 0 && <section><h3 className="font-semibold">Kronologi</h3><ol>{document.content.chronology.map(e => <li key={e.id}>{e.date ?? 'Tanggal belum diketahui'} · {e.title}</li>)}</ol></section>}
    {[true,false].map(approved => <section key={String(approved)}><h3 className="font-semibold">{approved ? 'Temuan disetujui' : 'Petunjuk yang belum dikonfirmasi'}</h3>
      {document.content.findings.filter(n => (n.status === 'approved') === approved).map(n => <p className="border-l-2 pl-3 py-1" key={n.id}>{n.label}
        <small className="block text-muted-foreground">{n.status === 'clarification' ? 'Perlu klarifikasi' : approved ? 'Disetujui' : 'Usulan'} · {n.sources.join(', ') || 'Tanpa sumber tertaut'}</small></p>)}</section>)}</article>;
}

export function OfficialReport({ detail, snapshot }: { detail: CaseDetail; snapshot: Snapshot }) {
  const path = '/' + detail.id + '/document';
  const data = usePhaseData<{document: CaseDocument | null}>('/cases' + path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing,setEditing] = useState(false);
  const prior = data.value?.document;
  const items = [...snapshot.nodes.map(n=>({id:n.id,label:n.label})), ...snapshot.edges.map(e=>({id:e.id,label:e.rationale})), ...snapshot.events.map(e=>({id:e.id,label:e.title}))];
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      await runCase(path,'POST',{version: Number(fields.get('version')), canvasVersion: Number(fields.get('canvasVersion')),
        summary:fields.get('summary'), items:fields.getAll('items')});
      data.reload(); setEditing(false);
    } catch (e) { setError(caseError(e)); } finally { setBusy(false); }
  }
  return <section className="space-y-4">
    {(error || data.error) && <p role="alert">{error || data.error}</p>}
    {prior ? <DocumentView document={prior}/> : data.value && <p>Belum ada versi resmi report kasus.</p>}
    {data.value && ['owner','moderator'].includes(detail.role) && !editing && <Button onClick={()=>setEditing(true)}>Susun report kasus</Button>}
    {editing && <form onSubmit={publish} className="grid gap-3 rounded-xl border bg-card p-4">
      <input type="hidden" name="version" defaultValue={prior?.version ?? 0}/><input type="hidden" name="canvasVersion" defaultValue={snapshot.version}/>
      <label>Ringkasan versi publik<Textarea name="summary" defaultValue={prior?.content.summary} required maxLength={3000}/></label>
      <fieldset className="grid gap-2"><legend>Pilih materi yang layak dibaca publik</legend>
        {items.map(item=><label key={item.id} className="flex gap-2"><input type="checkbox" name="items" value={item.id}
          defaultChecked={prior?.content.findings.some(n=>n.id===item.id) || prior?.content.chronology.some(e=>e.id===item.id)}/>{item.label}</label>)}</fieldset>
      <p className="text-sm text-muted-foreground">Periksa data pribadi dan dugaan sebelum menetapkan versi yang dapat dibaca pengunjung setelah publikasi kasus.</p>
      <div className="flex gap-2"><Button disabled={busy}>Tetapkan versi resmi</Button><Button type="button" variant="outline" onClick={()=>setEditing(false)}>Batal</Button></div>
    </form>}
  </section>;
}
