'use client';

import { Background, ConnectionMode, Controls, Handle, Position, ReactFlow, useNodesState, useUpdateNodeInternals, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react';
import { Dialog } from 'radix-ui';
import { Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { nodeKinds, nodeSides, relationKinds, type Point, type CaseNode, type CaseEdge, type NodeSide } from '@/contracts/cases-v1';
import { nodeLabels, relationLabels, type Snapshot } from './api';
import { NodeDetailFields, NodePreview } from './node-details';
import { SourceField, SourceList, sourceFrom } from './source-fields';

const statusLabels = { proposal: 'Usulan', approved: 'Disetujui', clarification: 'Perlu klarifikasi' };
export type SaveCase = (path: string, method: string, input: object) => Promise<boolean>;
type Selection = { type: 'node' | 'edge'; id?: string; connection?: Connection };
const sides = {
  top: { position: Position.Top, label: 'atas' },
  bottom: { position: Position.Bottom, label: 'bawah' },
  right: { position: Position.Right, label: 'kanan' },
  left: { position: Position.Left, label: 'kiri' },
} satisfies Record<NodeSide, { position: Position; label: string }>;

type GraphItem = Pick<CaseNode, 'id' | 'status' | 'position' | 'kind' | 'label' | 'detail'> & Partial<Pick<CaseNode, 'sources'>>;
type GraphNode = Node<{ item: GraphItem }, 'case'>;

function activateHandle(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.click();
}

function CanvasNode({ id, data: { item }, isConnectable }: NodeProps<GraphNode>) {
  const updateNodeInternals = useUpdateNodeInternals();
  useEffect(() => { updateNodeInternals(id); }, [id, updateNodeInternals]);
  const imageSource = item.kind === 'EVIDENCE'
    ? item.sources?.findLast(source => source.kind === 'evidence' || source.kind === 'message')
    : undefined;
  return <>
    <span className="block text-xs font-medium text-primary">{nodeLabels[item.kind]}</span>
    <strong className="block text-sm leading-snug">{item.label}</strong>
    <NodePreview detail={item.detail} imageSource={imageSource} />
    <small className="mt-2 block text-xs">{statusLabels[item.status]}</small>
    {nodeSides.map(side => <Handle key={side} id={side} type="source" position={sides[side].position}
      isConnectable={isConnectable} role="button" tabIndex={isConnectable ? 0 : -1} onKeyDown={activateHandle}
      aria-label={`Titik ${sides[side].label} ${item.label}`} />)}
  </>;
}
const nodeTypes = { case: CanvasNode };

export function Diagram({ snapshot, editable, onMove, onConnect, onRemoveEdge }: {
  snapshot: { nodes: GraphItem[]; edges: Pick<CaseEdge, 'id' | 'status' | 'from' | 'to' | 'fromSide' | 'toSide' | 'kind'>[] }; editable: boolean; onMove(id: string, position: Point): void; onConnect?(connection: Connection): void; onRemoveEdge?(id: string): void;
}) {
  const [nodes, , onNodesChange] = useNodesState<GraphNode>(snapshot.nodes.map(node => ({
    id: node.id, type: 'case', initialWidth: 210, initialHeight: 80, position: { ...node.position }, data: { item: node },
    className: 'case-graph-node ' + node.status, ariaLabel: nodeLabels[node.kind] + ', ' + node.label + ', ' + statusLabels[node.status],
  })));
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>();
  const canRemoveEdge = editable && !!onRemoveEdge;
  const edges: Edge[] = snapshot.edges.map(edge => ({
    id: edge.id, style: { stroke: edge.status === 'approved' ? 'var(--primary)' : 'var(--warning)', strokeDasharray: edge.status === 'approved' ? undefined : '5 4' }, source: edge.from, target: edge.to, label: relationLabels[edge.kind],
    sourceHandle: edge.fromSide ?? 'bottom', targetHandle: edge.toSide ?? 'top',
    ariaLabel: relationLabels[edge.kind] + ', ' + statusLabels[edge.status],
    selectable: canRemoveEdge, focusable: canRemoveEdge,
    selected: canRemoveEdge && selectedEdgeId === edge.id,
    interactionWidth: 24,
  }));

  return <div className="h-80 rounded-xl border bg-muted/40 sm:h-[29rem]" aria-label="Diagram proposal kasus">
    <ReactFlow nodeTypes={nodeTypes} nodes={nodes} edges={edges} fitView fitViewOptions={{ padding: 0.3, maxZoom: 1.15 }}
      connectionMode={ConnectionMode.Loose} nodesDraggable={editable} nodesConnectable={editable && !!onConnect} edgesReconnectable={false}
      isValidConnection={connection => connection.source !== connection.target}
      onConnect={editable ? onConnect : undefined} deleteKeyCode={null}
      elevateEdgesOnSelect
      multiSelectionKeyCode={null}
      onEdgesChange={changes => {
        setSelectedEdgeId(current => {
          for (const change of changes) {
            if (change.type !== 'select') continue;
            if (change.selected) current = change.id;
            else if (current === change.id) current = undefined;
          }
          return current;
        });
      }}
      onEdgeClick={(event, edge) => {
        if (!canRemoveEdge) return;
        setSelectedEdgeId(edge.id);
        if (event.currentTarget instanceof SVGElement) event.currentTarget.focus();
      }}
      onKeyDown={event => {
        if (!canRemoveEdge || event.key !== 'Delete' || event.repeat || !selectedEdgeId) return;
        const target = event.target;
        if (!(target instanceof SVGElement) || target.closest('.react-flow__edge')?.getAttribute('data-id') !== selectedEdgeId) return;
        event.preventDefault();
        onRemoveEdge?.(selectedEdgeId);
      }}
      onNodesChange={onNodesChange} onNodeDragStop={(_event, node) => onMove(node.id, node.position)}
      zoomOnScroll={false} panOnScroll={false} colorMode="dark"
      ariaLabelConfig={{ 'controls.ariaLabel': 'Kontrol diagram' }}>
      <Controls showInteractive={false} />
      <Background gap={20} size={1.5} color="var(--grid-dot)" />
    </ReactFlow>
  </div>;
}

export function CaseCanvas({ snapshot, editable, locked, save, sourceMessage, clearSource, mayReview }: {
  mayReview: boolean; sourceMessage?: { id: string; body: string; photo?: boolean }; clearSource(): void;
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
  const from = snapshot.nodes.find(item => item.id === (edge?.from ?? selection?.connection?.source));
  const to = snapshot.nodes.find(item => item.id === (edge?.to ?? selection?.connection?.target));
  const deletedSelection = selection?.type === 'edge' ? !from || !to : !!selection?.id && !node;
  const saveOperation = (operation: object) => save('/canvas', 'PATCH', { operations: [operation] });

  async function saveSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || locked || !editable || deletedSelection) return;
    const form = new FormData(event.currentTarget);
    setFormError('');
    const detailText = String(form.get('detail') ?? '').trim();
    const latitude = form.get('latitude');
    const longitude = form.get('longitude');
    if ((form.get('kind') === 'SOCIAL' || form.get('kind') === 'WEBSITE') && detailText && !/^https?:\/\//i.test(detailText)) {
      setFormError('Masukkan tautan yang diawali dengan https:// atau http://.');
      return;
    }
    const detail = latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) }
      : detailText ? { text: detailText } : null;
    const sources = sourceMessage ? [{ kind: 'message', id: sourceMessage.id }] : sourceFrom(form);
    const value = selection.type === 'node'
      ? { kind: form.get('kind'), label: form.get('label'), ...(detail || node?.detail ? { detail } : {}), position: node?.position ?? {
        x: (snapshot.nodes.length % 3) * 270, y: Math.floor(snapshot.nodes.length / 3) * 320,
      } }
      : { kind: form.get('kind'), from: from?.id, to: to?.id, rationale: form.get('rationale'),
        fromSide: edge?.fromSide ?? selection.connection?.sourceHandle ?? undefined,
        toSide: edge?.toSide ?? selection.connection?.targetHandle ?? undefined };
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
          <p className="text-sm text-muted-foreground">{editable ? 'Seret titik untuk membuat relasi. Klik kabel, lalu tekan Delete untuk menghapusnya.' : 'Node dan relasi adalah proposal investigasi.'}</p></div>
        {editable && <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setSelection({ type: 'node' })}><Plus aria-hidden="true" /> Node</Button>

        </div>}
      </div>
      <Diagram key={snapshot.version + ':' + diagramReset} snapshot={snapshot} editable={editable && !locked}
        onRemoveEdge={id => void saveOperation({ type: 'deleteEdge', id })}
        onConnect={connection => setSelection({ type: 'edge', connection })}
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
            <NodeFields node={node} sourceMessage={sourceMessage} />
          </> : <>
            <p className="break-words rounded-md bg-muted px-3 py-2 text-sm">{from?.label} → {to?.label}</p>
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
              </div>}
            </li>;
          })}
        </ul>
      </section>
    </aside>
  </div>;
}

function NodeFields({ node, sourceMessage }: { node?: CaseNode; sourceMessage?: { body: string; photo?: boolean } }) {
  const [kind, setKind] = useState<CaseNode['kind']>(node?.kind ?? (sourceMessage?.photo ? 'EVIDENCE' : 'OTHER'));
  return <>
    <Label htmlFor="node-label">Nama node</Label>
    <Input id="node-label" name="label" maxLength={120} required defaultValue={node?.label ?? (sourceMessage?.photo ? 'Foto diskusi' : sourceMessage?.body.slice(0, 120))} />
    <Label htmlFor="node-kind">Jenis node</Label>
    <NativeSelect id="node-kind" name="kind" className="w-full" value={kind} onChange={event => {
      const selected = nodeKinds.find(value => value === event.target.value);
      if (selected) setKind(selected);
    }}>
      {nodeKinds.map(value => <NativeSelectOption value={value} key={value}>{nodeLabels[value]}</NativeSelectOption>)}
    </NativeSelect>
    <NodeDetailFields key={kind} kind={kind} detail={node?.kind === kind ? node.detail : undefined} />
    {kind === 'EVIDENCE' && !sourceMessage && <p className="text-xs text-muted-foreground">
      Pilih gambar dari bukti laporan untuk menampilkan pratinjau pada node.
    </p>}
  </>;
}
