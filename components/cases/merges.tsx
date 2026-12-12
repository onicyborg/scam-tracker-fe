'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage, usePhaseData } from '@/components/phase07/api';
import { DocumentView, type CaseDocument } from './document';
import { caseError, runCase, type CaseDetail } from './api';

type Proposal = { id: string; other: string; reason: string; approved: boolean; mergedId: string | null };
type Origin = { id: string; title: string; description: string; documents: CaseDocument[];
  messages: {id: string; alias: string; body: string; photo: boolean}[]; evidence: {id:string; mime:string}[] };

export function CaseMerges({detail}: {detail: CaseDetail}) {
  const base = '/cases/' + detail.id;
  const proposals = usePhaseData<Proposal[]>(base + '/merges');
  const origins = usePhaseData<Origin[]>(base + '/origins');
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  async function decide(id:string,approve:boolean) {
    setPending(true);
    setError('');
    try {
      await runCase('/' + detail.id + '/merges/' + id,'POST',{approve});
      proposals.reload();
    } catch (cause) { setError(caseError(cause)); }
    finally { setPending(false); }
  }
  return <>
    <FormMessage error={error || proposals.error || origins.error}/>
    {proposals.value?.map(p => <section key={p.id} className="grid gap-2 rounded-xl border bg-card p-4">
      <h3 className="font-semibold">Penggabungan kasus</h3>
      <p>{p.reason}</p><small>Kasus terkait · {p.other}</small>
      {p.mergedId ? <Link className="underline" href={'/kasus/' + p.mergedId}>Buka ruang gabungan</Link>
        : <><p className="text-sm">Setelah kedua pemilik setuju, anggota aktif kedua kasus dapat melihat canvas, riwayat diskusi, foto, laporan resmi, dan bukti kedua kasus di ruang privat bersama.</p>
          {p.approved && <p role="status">Persetujuanmu tersimpan. Menunggu pemilik kasus lain.</p>}
          <div className="flex gap-2">{!p.approved && <Button disabled={pending} onClick={() => decide(p.id,true)}>Setujui penggabungan</Button>}
            <Button disabled={pending} variant="outline" onClick={() => decide(p.id,false)}>Tolak usulan</Button></div></>}
    </section>)}
    {origins.value?.map(origin => <details key={origin.id} className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Arsip kasus · {origin.title}</summary>
      <div className="mt-3 grid gap-3"><p>{origin.description}</p>
        {origin.documents.map(doc => <DocumentView key={doc.version} document={doc}/>)}
        {origin.messages.map(msg => <article key={msg.id}><strong>{msg.alias}</strong><p className="whitespace-pre-wrap">{msg.body}</p>
          {msg.photo && <a className="underline" href={'/api/v1'+base+'/origins/photo/'+msg.id}>Buka foto</a>}</article>)}
        {origin.evidence.map((item,index) => <a key={item.id} className="underline" href={'/api/v1'+base+'/origins/evidence/'+item.id}>Unduh bukti {index+1} · {item.mime}</a>)}
      </div>
    </details>)}
  </>;
}
