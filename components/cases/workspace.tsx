'use client';
import { sileo } from 'sileo';
import { reportRequest } from '@/components/reports/api';
import { RoomPanels } from './room-panels';

import Link from 'next/link';
import { ArrowLeft, CalendarDays, Download, GitBranch, History, LockKeyhole, MapPin, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Button } from '@/components/ui/button';
import { ReportRequestError } from '@/components/reports/api';
import { accessLost, caseError, displayDay, roleLabels, runCase, type CaseDetail, type HistoryItem, type Page, type Snapshot } from './api';
import type { Point } from '@/contracts/cases-v1';
import { CaseCanvas, type SaveCase } from './canvas';
import { OfficialReport } from './document';
import { PublicRoom } from './public-room';
import { CaseMembers } from './members';
import { SourceList } from './source-fields';
import { CaseTimeline } from './timeline';
import { Forum, ForumThread, type ForumPost } from '@/components/phase07/forum';
import { PrivateMap } from '@/components/phase07/maps';
import { ExportsPanel } from '@/components/phase07/exports';

const tabs = [
  { id: 'overview', name: 'Ringkasan', icon: LockKeyhole },
  { id: 'room', name: 'Ruang kasus', icon: GitBranch },
  { id: 'timeline', name: 'Kronologi', icon: CalendarDays },
  { id: 'map', name: 'Peta', icon: MapPin },
  { id: 'exports', name: 'Report kasus', icon: Download },
  { id: 'members', name: 'Anggota', icon: Users },
  { id: 'history', name: 'Riwayat', icon: History },
] as const;
const actionLabels: Record<string, string> = {
  created: 'Kasus dibuat', canvas: 'Canvas diperbarui', event_added: 'Kejadian ditambahkan',
  event_updated: 'Kejadian diubah', event_removed: 'Kejadian dihapus',
};

export function CaseWorkspace({ id }: { id: string }) {
  const [sourceMessage, setSourceMessage] = useState<ForumPost>();
  const path = '/' + id;
  const [tab, setTab] = useState<typeof tabs[number]['id']>('room');
  const [detail, setDetail] = useState<CaseDetail>();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [latest, setLatest] = useState(0);
  const [conflict, setConflict] = useState(false);
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletingCanvas, setDeletingCanvas] = useState(false);
  const [canvasInteracting, setCanvasInteracting] = useState(false);
  const [online, setOnline] = useState<{ id: string; alias: string }[] | null>(null);
  const [error, setError] = useState('');
  const request = useRef(0);
  const blocked = useRef(false);
  const ownCommit = useRef(false);
  const hasLoaded = useRef(false);

  const revokeAccess = useCallback(() => {
    blocked.current = true;
    request.current++;
    setLost(true);
    setDetail(undefined);
    setSnapshot(undefined);
    setError('');
  }, []);

  const load = useCallback(async (version?: number, signal?: AbortSignal) => {
    if (blocked.current) return;
    const sequence = ++request.current;
    try {
      const [caseDetail, content] = await Promise.all([
        runCase<CaseDetail>(path),
        runCase<Snapshot>(path + '/canvas' + (version ? '?version=' + version : '')),
      ]);
      if (sequence !== request.current || signal?.aborted) return;
      hasLoaded.current = true;
      setDetail(caseDetail);
      setSnapshot(content);
      setLatest(current => Math.max(current, content.currentVersion));
      setError('');
      setConflict(false);
    } catch (error) {
      if (sequence !== request.current || signal?.aborted) return;
      if (accessLost(error)) {
        revokeAccess();
      } else setError(caseError(error));
    }
  }, [path, revokeAccess]);

  useEffect(() => {
    const abort = new AbortController();
    queueMicrotask(() => { if (!abort.signal.aborted) void load(undefined, abort.signal); });
    return () => abort.abort();
  }, [load]);

  const active = !!detail;
  const checkAccess = useCallback(async () => {
    if (blocked.current) return;
    try {
      const info = await runCase<CaseDetail>(path);
      if (!blocked.current) {
        setDetail(info);
        setLatest(current => Math.max(current, info.version));
      }
    } catch (error) {
      if (accessLost(error)) revokeAccess();
    }
  }, [path, revokeAccess]);

  useEffect(() => {
    if (!active || lost) return;
    const socket = io({ transports: ['websocket'], addTrailingSlash: false, autoConnect: false });
    socket.on('connect', () => {
      socket.timeout(4500).emit('case:watch', id, (error: Error | null, reply?: { ok: boolean; version?: number }) => {
        if (!error && reply?.ok && reply.version) setLatest(current => Math.max(current, reply.version ?? 0));
        else void checkAccess();
      });
    });
    socket.on('case:presence', (event: { caseId: string; members: { id: string; alias: string }[] }) => {
      if (event.caseId === id) setOnline(event.members);
    });
    socket.on('disconnect', () => setOnline(null));
    socket.on('case:version', (event: { caseId: string; version: number }) => {
      if (event.caseId === id) setLatest(current => Math.max(current, event.version));
    });
    socket.on('case:revoked', (event: { caseId: string }) => {
      if (event.caseId === id) revokeAccess();
    });
    socket.connect();
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void checkAccess(); }, 15000);
    const onFocus = () => { void checkAccess(); };
    window.addEventListener('focus', onFocus);
    return () => {
      socket.disconnect();
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [active, checkAccess, id, lost, revokeAccess]);

  const displayedVersion = snapshot?.version;
  const viewingCurrent = displayedVersion === snapshot?.currentVersion;
  const canSync = tab === 'room' && viewingCurrent && !canvasInteracting && !busy && !deletingCanvas && !conflict && !lost;
  useEffect(() => {
    if (!canSync || !displayedVersion || latest <= displayedVersion) return;
    const abort = new AbortController();
    queueMicrotask(() => { if (!abort.signal.aborted) void load(undefined, abort.signal); });
    return () => abort.abort();
  }, [canSync, displayedVersion, latest, load]);

  const save: SaveCase = async (suffix, method, data, file) => {
    if (!snapshot || blocked.current || ownCommit.current || conflict) return false;
    const operations = (data as { operations?: { type: string; id?: string; position?: Point }[] }).operations;
    const operation = suffix === '/canvas' && operations?.length === 1 ? operations[0] : undefined;
    const removesNode = operation?.type === 'deleteNode';
    const removesEdge = operation?.type === 'deleteEdge';
    const isDeletion = removesNode || removesEdge;
    const movedPosition = operation?.type === 'moveNode' ? operation.position : undefined;

    ownCommit.current = true;
    if (isDeletion) setDeletingCanvas(true);
    else setBusy(true);
    setError('');
    try {
      const input = { ...data, expectedVersion: snapshot.version };
      const result = file ? await reportRequest<{ version: number }>('/cases' + path + suffix, {
        method, headers: { 'Content-Type': file.type, 'X-Node-Metadata': encodeURIComponent(JSON.stringify(input)) }, body: file,
      }) : await runCase<{ version: number }>(path + suffix, method, input, !isDeletion && !movedPosition);
      if (isDeletion) {
        const deletedId = operation?.id;
        setSnapshot(current => current?.version === snapshot.version ? {
          ...current, version: result.version, currentVersion: result.version,
          nodes: removesNode ? current.nodes.filter(node => node.id !== deletedId) : current.nodes,
          edges: current.edges.filter(edge => removesNode ? edge.from !== deletedId && edge.to !== deletedId : edge.id !== deletedId),
        } : current);
        sileo.success({ title: removesNode ? 'Node dihapus' : 'Relasi dihapus' });
      } else if (movedPosition) {
        setSnapshot(current => current?.version === snapshot.version ? {
          ...current, version: result.version, currentVersion: result.version,
          nodes: current.nodes.map(node => node.id === operation?.id ? { ...node, position: movedPosition } : node),
        } : current);
      } else {
        await load();
      }
      setLatest(current => Math.max(current, result.version));

      return !blocked.current;
    } catch (error) {
      if (accessLost(error)) { revokeAccess(); return false; }
      if (error instanceof ReportRequestError && error.status === 409) setConflict(true);
      setError(caseError(error));
      return false;
    } finally {
      ownCommit.current = false;
      if (isDeletion) setDeletingCanvas(false);
      else setBusy(false);
    }
  };

  return <div className="min-w-0 space-y-4">
    <Link href="/kasus" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Kasus saya</Link>
    {lost ? <PublicRoom id={id} /> : <>
      {!detail && !error && <p role="status" className="text-sm text-muted-foreground">Memuat kasus…</p>}
      {detail && <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold tracking-tight">{detail.title}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <LockKeyhole aria-hidden="true" className="size-4" /> {detail.published ? 'Publik' : 'Privat'} · {roleLabels[detail.role]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {online && <details className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md border bg-card px-2.5 py-1 text-sm">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              {online.length} online
            </summary>
            <ul className="absolute right-0 z-20 mt-1 max-h-56 min-w-40 overflow-auto rounded-md border bg-card p-2 text-sm shadow-lg">
              {online.map(member => <li className="break-words px-2 py-1" key={member.id}>{member.alias}</li>)}
            </ul>
          </details>}
          {snapshot && <span className="rounded-md border bg-card px-2.5 py-1 text-sm tabular-nums">Versi {snapshot.version}</span>}
        </div>
      </header>}
      {detail && <nav aria-label="Bagian kasus" className="flex flex-wrap gap-1 border-b pb-2">
        {tabs.map(({ id, name, icon: Icon }) => <Button key={id} type="button" size="sm"
          variant={tab === id ? 'secondary' : 'ghost'} aria-current={tab === id ? 'page' : undefined}
          onClick={() => { setTab(id); setCanvasInteracting(false); }}><Icon aria-hidden="true" />{name}</Button>)}
      </nav>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-card p-3 text-sm text-destructive">
        <span>{error} {error === 'Masuk untuk membuka kasus.' && <Link className="underline" href="/masuk">Masuk</Link>}</span>
        {conflict && <Button variant="outline" disabled={busy} onClick={() => void load()}>Tinjau versi terbaru</Button>}
        {!detail && error !== 'Masuk untuk membuka kasus.' && <Button variant="outline" onClick={() => void load()}>Coba lagi</Button>}
      </div>}
      {snapshot && latest > snapshot.version && !conflict && !deletingCanvas && !busy && !canvasInteracting && !canSync && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/50 p-3">
        <p role="status" className="text-sm">Versi {latest} tersedia. Kamu sedang melihat versi {snapshot.version}.</p>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void load()}>Muat versi terbaru</Button>
      </div>}
      {detail && snapshot && <>
        {tab === 'overview' && <CaseOverview detail={detail} snapshot={snapshot} />}
        {tab === 'room' && <RoomPanels storageKey={'discussion-width:'+id} canvas={<CaseCanvas caseId={id} onInteractionChange={setCanvasInteracting} saveError={error} mayReview={detail.role === 'owner' || detail.role === 'moderator'} sourceMessage={sourceMessage} clearSource={() => setSourceMessage(undefined)} snapshot={snapshot} editable={detail.role !== 'viewer' && snapshot.version === snapshot.currentVersion}
          locked={busy || conflict} save={save} />} chat={detail.threadId ? <ForumThread id={detail.threadId} embedded canModerate={detail.role === 'owner' || detail.role === 'moderator'} onFinding={detail.role !== 'viewer' && snapshot.version === snapshot.currentVersion ? setSourceMessage : undefined} /> : <Forum caseId={id} />} />}
        {tab === 'timeline' && <CaseTimeline snapshot={snapshot} editable={detail.role !== 'viewer' && snapshot.version === snapshot.currentVersion}
          locked={busy || conflict} save={save} />}
        {tab === 'map' && <PrivateMap id={id} events={snapshot.events} version={snapshot.version} editable={detail.role !== 'viewer' && snapshot.version === snapshot.currentVersion} />}
        {tab === 'exports' && <><OfficialReport detail={detail} snapshot={snapshot} /><ExportsPanel detail={detail} initialVersion={snapshot.version} /></>}
        {tab === 'members' && <CaseMembers detail={detail} refresh={checkAccess} />}
        {tab === 'history' && <CaseHistory key={snapshot.currentVersion} path={path} select={async version => { await load(version); setTab('room'); }} />}
      </>}
    </>}
  </div>;
}

function CaseOverview({ detail, snapshot }: { detail: CaseDetail; snapshot: Snapshot }) {
  const all = [...snapshot.nodes, ...snapshot.edges, ...snapshot.events];
  const sources = [...new Map(all.flatMap(item => item.sources).map(source => [JSON.stringify(source), source])).values()];
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold">Ringkasan kasus</h2>
      <p className="whitespace-pre-line break-words text-sm">{detail.description || 'Belum ada ringkasan.'}</p>
      <dl className="grid grid-cols-3 gap-2 border-t pt-3 text-sm">
        {([['Node', snapshot.nodes.length], ['Relasi', snapshot.edges.length], ['Kejadian', snapshot.events.length]] as const).map(([label, value]) =>
          <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
    </section>
    <section className="space-y-2 rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold">Sumber tertaut</h2>
      <SourceList sources={sources} restrictedSources={all.reduce((count, item) => count + item.restrictedSources, 0)} />
    </section>
  </div>;
}

function CaseHistory({ path, select }: { path: string; select(version: number): Promise<void> }) {
  const [items, setItems] = useState<HistoryItem[]>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    runCase<Page<HistoryItem, number>>(path + '/history').then(page => {
      if (live) { setItems(page.items); setCursor(page.nextCursor); }
    }).catch(error => { if (live) setError(caseError(error)); });
    return () => { live = false; };
  }, [path]);
  async function more() {
    if (!cursor) return;
    setBusy(true);
    try {
      const page = await runCase<Page<HistoryItem, number>>(path + '/history?before=' + cursor);
      setItems(items => [...(items ?? []), ...page.items]);
      setCursor(page.nextCursor);
      setError('');
    } catch (error) { setError(caseError(error)); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-4xl space-y-3">
    <h2 className="text-lg font-semibold">Riwayat versi</h2>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!items && !error && <p role="status" className="text-sm text-muted-foreground">Memuat riwayat…</p>}
    {items && <ol className="divide-y rounded-xl border bg-card">
      {items.map(item => <li key={item.version} className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <p className="font-medium">Versi {item.version} · {actionLabels[item.action] ?? item.action}</p>
          <p className="text-sm text-muted-foreground">{displayDay(item.createdAt)}{item.alias ? ' · ' + item.alias : ''}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void select(item.version)}>Buka versi {item.version}</Button>
      </li>)}
    </ol>}
    {cursor && <Button variant="outline" disabled={busy} onClick={() => void more()}>Muat versi lebih lama</Button>}
  </section>;
}
