'use client';

import { Background, Controls, Position, ReactFlow, useNodesState, type Edge, type Node } from '@xyflow/react';
import { Dialog } from 'radix-ui';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { nodeKinds, relationKinds, type Point } from '@/contracts/cases-v1';
import { nodeLabels, relationLabels, type Snapshot } from './api';
import { SourceField, SourceList, sourceFrom } from './source-fields';

const statusLabels = { proposal: 'Usulan', approved: 'Disetujui', clarification: 'Perlu klarifikasi' };
export type SaveCase = (path: string, method: string, input: object) => Promise<boolean>;
type Selection = { type: 'node' | 'edge'; id?: string; from?: string; to?: string };

export function Diagram({ snapshot, editable, onMove, onConnect }: {
  snapshot: { nodes: Pick<Snapshot['nodes'][number], 'id' | 'status' | 'position' | 'kind' | 'label'>[]; edges: Pick<Snapshot['edges'][number], 'id' | 'status' | 'from' | 'to' | 'kind'>[] }; editable: boolean; onMove(id: string, position: Point): void; onConnect?(from: string, to: string): void;
}) {
  const [nodes, , onNodesChange] = useNodesState<Node>(snapshot.nodes.map(node => ({
    id: node.id, sourcePosition: Position.Right, targetPosition: Position.Left, position: { ...node.position }, data: { label: <><small>{nodeLabels[node.kind]}</small><strong>{node.label}</strong><small className="block">{statusLabels[node.status]}</small></> },
    className: 'case-graph-node ' + node.status, ariaLabel: nodeLabels[node.kind] + ', ' + node.label + ', ' + statusLabels[node.status],
  })));
  const edges: Edge[] = snapshot.edges.map(edge => ({
    id: edge.id, style: { stroke: edge.status === 'approved' ? 'var(--primary)' : 'var(--warning)', strokeDasharray: edge.status === 'approved' ? undefined : '5 4' }, source: edge.from, target: edge.to, label: relationLabels[edge.kind],
    ariaLabel: relationLabels[edge.kind] + ', ' + statusLabels[edge.status], selectable: false,
  }));

  return <div className="h-80 rounded-xl border bg-muted/40 sm:h-[29rem]" aria-label="Diagram proposal kasus">
    <ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{ padding: 0.3, maxZoom: 1.15 }}
      nodesDraggable={editable} nodesConnectable={editable && !!onConnect} edgesReconnectable={false}
      isValidConnection={connection => connection.source !== connection.target}
      onConnect={({source, target}) => { if (editable) onConnect?.(source, target); }} deleteKeyCode={null}
      onNodesChange={onNodesChange} onNodeDragStop={(_event, node) => onMove(node.id, node.position)}
      zoomOnScroll={false} panOnScroll={false} colorMode="dark"
      ariaLabelConfig={{ 'controls.ariaLabel': 'Kontrol diagram' }}>
      <Controls showInteractive={false} />
      <Background gap={20} size={1.5} color="var(--grid-dot)" />
    </ReactFlow>
  </div>;
}

export function CaseCanvas({ snapshot, editable, locked, save, sourceMessage, clearSource, mayReview }: {
  mayReview: boolean; sourceMessage?: { id: string; body: string }; clearSource(): void;
  snapshot: Snapshot; editable: boolean; locked: boolean; save: SaveCase;
}) {
  const [draft, setSelection] = useState<Selection>();
  const selection: Selection | undefined = sourceMessage ? { type: 'node' } : draft;
  const [formError, setFormError] = useState('');
  function closeEditor() {
    clearSource();
    setSelection(undefined);
    setFormError('');
  }
  const [position, setPosition] = useState<{ id: string; point: Point }>();
  const [diagramReset, setDiagramReset] = useState(0);
  const node = selection?.type === 'node' ? snapshot.nodes.find(item => item.id === selection.id) : undefined;
  const edge = selection?.type === 'edge' ? snapshot.edges.find(item => item.id === selection.id) : undefined;
  const deletedSelection = !!selection?.id && !node && !edge;
  const saveOperation = (operation: object) => save('/canvas', 'PATCH', { operations: [operation] });

  async function saveSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || locked || !editable) return;
    const form = new FormData(event.currentTarget);
    setFormError('');
    if (selection.type === 'edge' && form.get('from') === form.get('to')) {
      setFormError('Pilih dua node yang berbeda.');
      return;
    }
    const sources = sourceMessage ? [{ kind: 'message', id: sourceMessage.id }] : sourceFrom(form);
    const value = selection.type === 'node'
      ? { kind: form.get('kind'), label: form.get('label'), position: node?.position ?? {
        x: (snapshot.nodes.length % 3) * 270, y: Math.floor(snapshot.nodes.length / 3) * 100,
      } }
      : { kind: form.get('kind'), from: form.get('from'), to: form.get('to'), rationale: form.get('rationale') };
    const type = selection.type === 'node' ? selection.id ? 'editNode' : 'addNode' : selection.id ? 'editEdge' : 'addEdge';
    const operations = [{ type, ...(selection.id ? { id: selection.id } : {}), value: selection.id ? value : { ...value, sources } }];
    const changes = selection.id && sources.length
      ? [...operations, { type: 'addSource', target: selection.type, id: selection.id, source: sources[0] }]
      : operations;
    if (await save('/canvas', 'PATCH', { operations: changes })) closeEditor();
    else setFormError('Perubahan belum tersimpan. Periksa isian atau tutup dialog untuk melihat status kasus.');
  }

  return <div className="grid min-w-0 gap-4">
    <section aria-labelledby="case-graph-heading" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-lg font-semibold" id="case-graph-heading">Peta hubungan</h2>
          <p className="text-sm text-muted-foreground">{editable ? 'Seret titik kanan node ke titik kiri node tujuan untuk membuat relasi.' : 'Node dan relasi adalah proposal investigasi.'}</p></div>
        {editable && <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setSelection({ type: 'node' })}><Plus aria-hidden="true" /> Node</Button>
          <Button type="button" size="sm" variant="outline" disabled={snapshot.nodes.length < 2}
            onClick={() => setSelection({ type: 'edge' })}><Plus aria-hidden="true" /> Relasi</Button>
        </div>}
      </div>
      <Diagram key={snapshot.version + ':' + diagramReset} snapshot={snapshot} editable={editable && !locked}
        onConnect={(from, to) => setSelection({ type: 'edge', from, to })}
        onMove={(id, point) => setPosition({ id, point })} />
      {snapshot.nodes.length === 0 && <p className="text-sm text-muted-foreground">Belum ada node. Tambahkan entitas atau kejadian untuk mulai menyusun hubungan.</p>}
      {position && editable && <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <p className="mr-auto text-sm">Posisi baru untuk {snapshot.nodes.find(item => item.id === position.id)?.label ?? 'node'}.</p>
        <Button type="button" variant="ghost" onClick={() => { setPosition(undefined); setDiagramReset(value => value + 1); }}>Batal</Button>
        <Button type="button" disabled={locked || !snapshot.nodes.some(item => item.id === position.id)} onClick={async () => {
          if (await saveOperation({ type: 'moveNode', id: position.id, position: position.point })) setPosition(undefined);
        }}>Simpan posisi</Button>
      </div>}
    </section>
    <aside className="min-w-0 space-y-3" aria-label="Daftar node dan relasi">
      {editable && selection && <Dialog.Root open onOpenChange={open => { if (!open) closeEditor(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
          <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
        <Dialog.Title className="mb-4 text-lg font-semibold">{selection.id ? 'Ubah' : 'Tambah'} {selection.type === 'node' ? 'node' : 'relasi'}</Dialog.Title>
        <form key={selection.type + ':' + (selection.id ?? 'new')} onSubmit={saveSelection}
        className="space-y-3">
        {deletedSelection ? <p role="alert" className="text-sm text-destructive">Item ini sudah dihapus dari versi terbaru.</p> : <>
          {selection.type === 'node' ? <>
            <Label htmlFor="node-label">Nama node</Label>
            <Input id="node-label" name="label" maxLength={120} required defaultValue={node?.label ?? sourceMessage?.body.slice(0,120)} />
            <Label htmlFor="node-kind">Jenis node</Label>
            <NativeSelect id="node-kind" name="kind" className="w-full" defaultValue={node?.kind ?? (sourceMessage ? 'OTHER' : undefined)}>
              {nodeKinds.map(kind => <NativeSelectOption value={kind} key={kind}>{nodeLabels[kind]}</NativeSelectOption>)}
            </NativeSelect>
          </> : <>
            {(['from', 'to'] as const).map(side => <div className="space-y-1.5" key={side}>
              <Label htmlFor={'edge-' + side}>{side === 'from' ? 'Dari node' : 'Ke node'}</Label>
              <NativeSelect id={'edge-' + side} name={side} className="w-full" required defaultValue={edge?.[side] ?? selection[side] ?? ''}>
                <NativeSelectOption value="">Pilih node</NativeSelectOption>
                {snapshot.nodes.map(item => <NativeSelectOption key={item.id} value={item.id}>{item.label}</NativeSelectOption>)}
              </NativeSelect>
            </div>)}
            <Label htmlFor="edge-kind">Jenis relasi</Label>
            <NativeSelect id="edge-kind" name="kind" className="w-full" defaultValue={edge?.kind}>
              {relationKinds.map(kind => <NativeSelectOption value={kind} key={kind}>{relationLabels[kind]}</NativeSelectOption>)}
            </NativeSelect>
            <Label htmlFor="edge-rationale">Alasan hubungan</Label>
            <Textarea id="edge-rationale" name="rationale" required maxLength={400} defaultValue={edge?.rationale} />
          </>}
          {sourceMessage ? <p className="text-sm text-muted-foreground">Sumber: pesan diskusi terpilih</p> : <SourceField required={selection.type === 'edge' && !selection.id} />}
        </>}
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={locked || deletedSelection}>{selection.type === 'node' ? 'Simpan node' : 'Simpan relasi'}</Button>
          <Button type="button" variant="ghost" onClick={closeEditor}>Batal</Button>
        </div>
      </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      <section className="overflow-hidden rounded-xl border bg-card">
        <h3 className="border-b px-4 py-3 font-semibold">Node ({snapshot.nodes.length})</h3>
        <ul className="divide-y">
          {snapshot.nodes.map(item => <li key={item.id} className="space-y-1 px-4 py-3">
            <p className="break-words text-sm font-medium">{item.label}</p>
            <p className="text-xs text-muted-foreground">{nodeLabels[item.kind]} · {statusLabels[item.status]}</p>
            <SourceList {...item} />
              {editable && mayReview && <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={locked || item.status === 'approved'} onClick={() => void saveOperation({ type: 'review', target: 'node', id: item.id, status: 'approved' })}>Setujui</Button>
                <Button size="sm" variant="ghost" disabled={locked || item.status === 'clarification'} onClick={() => void saveOperation({ type: 'review', target: 'node', id: item.id, status: 'clarification' })}>Minta klarifikasi</Button>
              </div>}
            {editable && <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => setSelection({ type: 'node', id: item.id })} aria-label={'Ubah node ' + item.label}>Ubah</Button>
              <Button size="sm" variant="ghost" disabled={locked} aria-label={'Hapus node ' + item.label} onClick={() => {
                const connected = snapshot.edges.some(edge => edge.from === item.id || edge.to === item.id);
                if (window.confirm(connected ? 'Hapus node dan seluruh relasi terkait?' : 'Hapus node ini?')) {
                  void saveOperation({ type: 'deleteNode', id: item.id });
                }
              }}>Hapus</Button>
            </div>}
          </li>)}
        </ul>
      </section>
      <section className="overflow-hidden rounded-xl border bg-card">
        <h3 className="border-b px-4 py-3 font-semibold">Relasi ({snapshot.edges.length})</h3>
        <ul className="divide-y">
          {snapshot.edges.map(item => {
            const from = snapshot.nodes.find(node => node.id === item.from);
            const to = snapshot.nodes.find(node => node.id === item.to);
            return <li key={item.id} className="space-y-1 px-4 py-3">
              <p className="break-words text-sm font-medium">{from?.label} → {to?.label}</p>
              <p className="text-xs text-muted-foreground">{relationLabels[item.kind]} · {statusLabels[item.status]}</p>
              <p className="break-words text-sm">{item.rationale}</p>
              <SourceList {...item} />
              {editable && mayReview && <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={locked || item.status === 'approved'} onClick={() => void saveOperation({ type: 'review', target: 'edge', id: item.id, status: 'approved' })}>Setujui</Button>
                <Button size="sm" variant="ghost" disabled={locked || item.status === 'clarification'} onClick={() => void saveOperation({ type: 'review', target: 'edge', id: item.id, status: 'clarification' })}>Minta klarifikasi</Button>
              </div>}
              {editable && <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={() => setSelection({ type: 'edge', id: item.id })}>Ubah relasi</Button>
                <Button size="sm" variant="ghost" disabled={locked} onClick={() => {
                  if (window.confirm('Hapus relasi ini?')) void saveOperation({ type: 'deleteEdge', id: item.id });
                }}>Hapus relasi</Button>
              </div>}
            </li>;
          })}
        </ul>
      </section>
    </aside>
  </div>;
}
