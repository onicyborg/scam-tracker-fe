'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { caseError, runCase } from './api';
import Link from 'next/link';
import { usePhaseData } from '@/components/phase07/api';
import { ForumThread } from '@/components/phase07/forum';
import { DocumentView, type CaseDocument } from './document';
import { Diagram } from './canvas';
import type { ComponentProps } from 'react';

export function PublicRoom({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const data = usePhaseData<{ document: CaseDocument | null; summary: string; signedIn: boolean; requestStatus: string | null } & ComponentProps<typeof Diagram>['snapshot']>('/cases/public/' + id, 15000);
  if (!data.value) return <p role="status">{data.error || 'Memuat kasus publik…'}</p>;
  return <div className="space-y-4"><Link href="/kasus" className="text-sm text-primary underline">Jelajahi kasus</Link>
    <header><h1 className="text-3xl font-semibold">Kasus {id.slice(-6)}</h1><p>{data.value.summary}</p>
      {data.value.requestStatus === 'pending' ? <p>Permintaan bergabung menunggu keputusan.</p>
        : data.value.requestStatus === 'approved' ? <Button onClick={() => location.reload()}>Buka sebagai anggota</Button>
        : data.value.requestStatus === 'rejected' ? <p>Permintaan bergabung ditolak.</p>
        : data.value.signedIn ? <Button disabled={busy} onClick={async () => {
          setBusy(true); try { await runCase('/' + id + '/requests', 'POST', {}); data.reload(); }
          catch (e) {setFeedback(caseError(e));} finally {setBusy(false);}
        }}>Minta bergabung</Button> : <Button asChild><Link href="/masuk">Masuk untuk bergabung</Link></Button>}
      {feedback && <p role="status">{feedback}</p>}</header>
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]"><section><h2 className="mb-2 font-semibold">Canvas informasi</h2>
      <Diagram key={JSON.stringify(data.value.nodes)} snapshot={data.value} editable={false} onMove={() => undefined} /></section>
      <aside className="min-w-0 rounded-lg border bg-card p-4"><ForumThread id={id} embedded readOnly /></aside></div>{data.value.document && <DocumentView document={data.value.document}/>}</div>;
}
