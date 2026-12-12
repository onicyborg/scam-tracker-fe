'use client';

import { applyNodeChanges, Background, ConnectionMode, Controls, Handle, Position, ReactFlow, useUpdateNodeInternals, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react';
import { Dialog } from 'radix-ui';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { nodeKinds, nodeSides, relationKinds, type Point, type CaseNode, type CaseEdge, type NodeSide } from '@/contracts/cases-v1';
import { nodeLabels, relationLabels, type Snapshot } from './api';
import { nodeIcons, NodeDetailFields, NodePreview } from './node-details';
import { SourceList } from './source-fields';

const statusLabels = { proposal: 'Usulan', approved: 'Disetujui', clarification: 'Perlu klarifikasi' };
export type SaveCase = (path: string, method: string, input: object, file?: File) => Promise<boolean>;
type Selection = { type: 'node' | 'edge'; id?: string; connection?: Connection };
const sides = {
  top: { position: Position.Top, label: 'atas' },
  bottom: { position: Position.Bottom, label: 'bawah' },
  right: { position: Position.Right, label: 'kanan' },
  left: { position: Position.Left, label: 'kiri' },
} satisfies Record<NodeSide, { position: Position; label: string }>;

type GraphItem = Pick<CaseNode, 'id' | 'status' | 'position' | 'kind' | 'label' | 'detail' | 'attachment'> & Partial<Pick<CaseNode, 'sources'>> & { isRoot?: boolean };
type GraphNode = Node<{ item: GraphItem; attachmentUrl?: string; onOpen?: (id: string) => void }, 'case'>;

function activateHandle(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.click();
}

function CanvasNode({ id, data: { item, attachmentUrl, onOpen }, isConnectable }: NodeProps<GraphNode>) {
  const updateNodeInternals = useUpdateNodeInternals();
  useEffect(() => { updateNodeInternals(id); }, [id, updateNodeInternals]);
  const Icon = nodeIcons[item.kind];
  const imageSource = item.kind === 'EVIDENCE'
    ? item.sources?.findLast(source => source.kind === 'evidence' || source.kind === 'message')
    : undefined;
  return <>
    <span className="flex items-center gap-1.5 text-xs font-medium text-primary"><Icon aria-hidden="true" className="size-4" />{item.isRoot ? 'Node pusat' : nodeLabels[item.kind]}</span>
    {onOpen ? <button type="button" className="nodrag block w-full break-words text-left text-sm font-semibold leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => onOpen(item.id)} onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      }}>{item.label}</button>
      : <strong className="block text-sm leading-snug">{item.label}</strong>}
    <NodePreview detail={item.detail} imageSource={imageSource} attachment={item.attachment} attachmentUrl={attachmentUrl} />
    <small className="mt-2 block text-xs">{statusLabels[item.status]}</small>
    {nodeSides.map(side => <Handle key={side} id={side} type="source" position={sides[side].position}
      isConnectable={isConnectable} role="button" tabIndex={isConnectable ? 0 : -1} onKeyDown={activateHandle}
      aria-label={`Titik ${sides[side].label} ${item.label}`} />)}
  </>;
}
const nodeTypes = { case: CanvasNode };

export function Diagram({ snapshot, editable, onMove, onDragStart, onConnect, onRemoveEdge, onRemoveNode, onOpenNode, attachmentPath }: {
  snapshot: { nodes: GraphItem[]; edges: Pick<CaseEdge, 'id' | 'status' | 'from' | 'to' | 'fromSide' | 'toSide' | 'kind'>[] }; editable: boolean; onMove(id: string, position: Point): Promise<boolean> | void; onDragStart?(): void; onConnect?(connection: Connection): void; onRemoveEdge?(id: string): void; onRemoveNode?(id: string): void; onOpenNode?(id: string): void; attachmentPath?: string;
}) {
  function graphNodes(previous: GraphNode[]) {
    const previousNodes = new Map(previous.map(node => [node.id, node]));
    return snapshot.nodes.map(node => {
      const prior = previousNodes.get(node.id);
      return {
        ...prior, id: node.id, type: 'case' as const, initialWidth: 210, initialHeight: 80,
        position: prior && prior.data.item.position.x === node.position.x && prior.data.item.position.y === node.position.y
          ? prior.position : { ...node.position },
        data: { item: node, onOpen: onOpenNode, attachmentUrl: attachmentPath && node.attachment
          ? attachmentPath.replace('{id}', node.attachment.id) : undefined },
        className: 'case-graph-node ' + node.status, ariaLabel: nodeLabels[node.kind] + ', ' + node.label + ', ' + statusLabels[node.status],
      };
    });
  }
  const [nodes, setNodes] = useState(() => graphNodes([]));
  const [renderedNodes, setRenderedNodes] = useState(snapshot.nodes);
  const [renderedAttachmentPath, setRenderedAttachmentPath] = useState(attachmentPath);
  if (renderedNodes !== snapshot.nodes || renderedAttachmentPath !== attachmentPath) {
    setRenderedNodes(snapshot.nodes);
    setRenderedAttachmentPath(attachmentPath);
    setNodes(graphNodes(nodes));
  }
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
      onNodeClick={(event, node) => {
        if (event.target instanceof Element && event.target.closest('a, button, [data-handleid]')) return;
        onOpenNode?.(node.id);
      }}
      onEdgeClick={(event, edge) => {
        if (!canRemoveEdge) return;
        setSelectedEdgeId(edge.id);
        if (event.currentTarget instanceof SVGElement) event.currentTarget.focus();
      }}
      onKeyDownCapture={event => {
        if (!editable || event.key !== 'Delete' || event.repeat || event.nativeEvent.isComposing
          || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const target = event.target;
        if (!(target instanceof Element) || target.closest('a, input, textarea, select, [contenteditable="true"], [data-handleid]')) return;
        const nodeId = target.closest<HTMLElement>('.case-graph-node')?.dataset.id;
        if (nodeId && onRemoveNode) {
          event.preventDefault();
          event.stopPropagation();
          onRemoveNode(nodeId);
        } else if (canRemoveEdge && selectedEdgeId && target.closest('.react-flow__edge')?.getAttribute('data-id') === selectedEdgeId) {
          event.preventDefault();
          event.stopPropagation();
          onRemoveEdge?.(selectedEdgeId);
        }
      }}
      onNodesChange={changes => setNodes(current => applyNodeChanges(changes, current))}
      autoPanOnNodeFocus={false}
      onNodeDragStart={onDragStart}
      onNodeDragStop={(_event, node) => {
        const original = snapshot.nodes.find(item => item.id === node.id)?.position;
        void Promise.resolve(onMove(node.id, node.position)).then(saved => {
          if (saved !== false || !original) return;
          setNodes(current => current.map(item => item.id === node.id ? { ...item, position: original } : item));
        });
      }}
      zoomOnScroll={false} panOnScroll={false} colorMode="dark"
      ariaLabelConfig={{ 'controls.ariaLabel': 'Kontrol diagram' }}>
      <Controls showInteractive={false} />
      <Background gap={20} size={1.5} color="var(--grid-dot)" />
    </ReactFlow>
  </div>;
}

export function CaseCanvas({ caseId, snapshot, editable, locked, save, sourceMessage, clearSource, mayReview, saveError, onInteractionChange }: {
  caseId: string; saveError?: string; onInteractionChange(active: boolean): void;
  mayReview: boolean; sourceMessage?: { id: string; body: string; photo?: boolean }; clearSource(): void;
  snapshot: Snapshot; editable: boolean; locked: boolean; save: SaveCase;
}) {
  const [inspectedId, setInspectedId] = useState<string>();
  const [removed, setRemoved] = useState<{ id: string; type: 'node' | 'edge'; version: number }>();
  const deleting = useRef(false);
  const inspectedDialog = useRef<HTMLDivElement>(null);
  const graphSection = useRef<HTMLElement>(null);

  function focusCanvasNode(id: string) {
    const node = graphSection.current?.querySelector<HTMLElement>('.case-graph-node[data-id="' + CSS.escape(id) + '"]');
    if (!node) return false;
    node.focus({ preventScroll: true });
    return true;
  }
  const inspected = snapshot.nodes.find(item => item.id === inspectedId);
  const hidden = removed?.version === snapshot.version ? removed : undefined;
  const visibleNodes = useMemo(() => hidden?.type === 'node'
    ? snapshot.nodes.filter(item => item.id !== hidden.id) : snapshot.nodes, [snapshot.nodes, hidden]);
  const visibleEdges = snapshot.edges.filter(item => hidden?.type === 'node'
    ? item.from !== hidden.id && item.to !== hidden.id : item.id !== hidden?.id);
  const attachmentPath = '/api/v1/cases/' + caseId + '/canvas/attachment/{id}'
    + (snapshot.version === snapshot.currentVersion ? '' : '?version=' + snapshot.version);
  const [draft, setSelection] = useState<Selection>();
  const selection: Selection | undefined = sourceMessage ? { type: 'node' }
    : draft ?? (editable && inspected && !inspected.isRoot ? { type: 'node', id: inspected.id } : undefined);
  const [formError, setFormError] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  function closeEditor() {
    clearSource();
    setSelection(undefined);
    setInspectedId(undefined);
    setFormError('');
    setSaveFailed(false);
  }
  const [dragging, setDragging] = useState(false);
  const interacting = dragging || !!selection || !!inspectedId;
  useEffect(() => { onInteractionChange(interacting); }, [interacting, onInteractionChange]);
  const node = selection?.type === 'node' ? snapshot.nodes.find(item => item.id === selection.id) : undefined;
  const edge = selection?.type === 'edge' ? snapshot.edges.find(item => item.id === selection.id) : undefined;
  const from = snapshot.nodes.find(item => item.id === (edge?.from ?? selection?.connection?.source));
  const to = snapshot.nodes.find(item => item.id === (edge?.to ?? selection?.connection?.target));
  const deletedSelection = selection?.type === 'edge' ? !from || !to : !!selection?.id && (!node || !!node.isRoot);
  const saveOperation = (operation: object) => save('/canvas', 'PATCH', { operations: [operation] });

  const remove = useCallback(async (type: 'node' | 'edge', id: string) => {
    if (!editable || locked || deleting.current) return;
    if (type === 'node' && snapshot.nodes.some(node => node.id === id && node.isRoot)) return;
    deleting.current = true;
    setRemoved({ id, type, version: snapshot.version });
    setInspectedId(undefined);
    setSelection(undefined);
    try {
      const ok = await save('/canvas', 'PATCH', { operations: [{ type: type === 'node' ? 'deleteNode' : 'deleteEdge', id }] });
      if (!ok) setRemoved(undefined);
    } finally {
      deleting.current = false;
    }
  }, [editable, locked, save, snapshot.nodes, snapshot.version]);

  const editingNodeId = node?.id;
  useEffect(() => {
    if (!editingNodeId || !editable || locked) return;
    function onDelete(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.key !== 'Delete' || event.repeat || event.isComposing
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      event.stopPropagation();
      if (editingNodeId) void remove('node', editingNodeId);
    }
    window.addEventListener('keydown', onDelete, true);
    return () => window.removeEventListener('keydown', onDelete, true);
  }, [editable, editingNodeId, locked, remove]);

  async function saveSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || locked || !editable || deletedSelection) return;
    const form = new FormData(event.currentTarget);
    setFormError('');
    setSaveFailed(false);
    const detailText = String(form.get('detail') ?? '').trim();
    const latitude = form.get('latitude');
    const longitude = form.get('longitude');
    if ((form.get('kind') === 'SOCIAL' || form.get('kind') === 'WEBSITE') && detailText && !/^https?:\/\//i.test(detailText)) {
      setFormError('Masukkan tautan yang diawali dengan https:// atau http://.');
      return;
    }
    const detail = latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) }
      : detailText ? { text: detailText } : null;
    const kind = form.get('kind');
    const label = kind === 'OTHER' ? detailText.slice(0, 120) : form.get('label');
    const nodePosition = node?.position ?? {
      x: (snapshot.nodes.length % 3) * 270, y: Math.floor(snapshot.nodes.length / 3) * 320,
    };
    const file = form.get('attachment');
    if (selection.type === 'node' && file instanceof File && file.name) {
      if (!file.size || file.size > 8 * 1024 * 1024) {
        setFormError('Pilih lampiran berisi data dengan ukuran maksimal 8 MiB.');
        return;
      }
      if (await save('/canvas/attachment', 'POST', { id: node?.id, kind, label: form.get('label'), position: nodePosition, name: file.name }, file)) closeEditor();
      else setSaveFailed(true);
      return;
    }
    const sources = selection.type === 'node' && sourceMessage ? [{ kind: 'message', id: sourceMessage.id }] : [];
    const value = selection.type === 'node'
      ? { kind, label, ...(detail || (node?.detail && kind !== 'QRIS') ? { detail } : {}), position: nodePosition }
      : { kind: form.get('kind'), from: from?.id, to: to?.id, rationale: form.get('rationale'),
        fromSide: edge?.fromSide ?? selection.connection?.sourceHandle ?? undefined,
        toSide: edge?.toSide ?? selection.connection?.targetHandle ?? undefined };
    const type = selection.type === 'node' ? selection.id ? 'editNode' : 'addNode' : selection.id ? 'editEdge' : 'addEdge';
    const operations = [{ type, ...(selection.id ? { id: selection.id } : {}), value: selection.id ? value : { ...value, sources } }];
    const changes = selection.id && sources.length
      ? [...operations, { type: 'addSource', target: selection.type, id: selection.id, source: sources[0] }]
      : operations;
    if (await save('/canvas', 'PATCH', { operations: changes })) closeEditor();
    else setSaveFailed(true);
  }

  return <div className="grid min-w-0 gap-4">
    <section ref={graphSection} aria-labelledby="case-graph-heading" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-lg font-semibold" id="case-graph-heading">Peta hubungan</h2>
          <p className="text-sm text-muted-foreground">{editable ? 'Klik node untuk mengubahnya. Seret titik untuk membuat relasi atau tekan Delete untuk menghapus item aktif.' : 'Node dan relasi adalah proposal investigasi.'}</p></div>
        {editable && <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setSelection({ type: 'node' })}><Plus aria-hidden="true" /> Node</Button>

        </div>}
      </div>
      <Diagram snapshot={{ nodes: visibleNodes, edges: visibleEdges }} editable={editable && !locked}
        attachmentPath={attachmentPath} onOpenNode={setInspectedId}
        onRemoveEdge={id => void remove('edge', id)}
        onRemoveNode={id => void remove('node', id)}
        onConnect={connection => setSelection({ type: 'edge', connection })}
        onDragStart={() => setDragging(true)}
        onMove={async (id, point) => {
          focusCanvasNode(id);
          try {
            const original = snapshot.nodes.find(item => item.id === id)?.position;
            if (!original || (original.x === point.x && original.y === point.y)) return true;
            return await saveOperation({ type: 'moveNode', id, position: point });
          } finally {
            setDragging(false);
          }
        }} />
      {visibleNodes.length === 0 && <p className="text-sm text-muted-foreground">Belum ada node. Tambahkan entitas atau kejadian untuk mulai menyusun hubungan.</p>}
    </section>
    <aside className="min-w-0 space-y-3" aria-label="Daftar node dan relasi">
      {inspected && (!editable || inspected.isRoot) && !selection && <Dialog.Root open onOpenChange={open => { if (!open) setInspectedId(undefined); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content aria-describedby={undefined}
            className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl border bg-card p-5 shadow-xl"
            tabIndex={-1} onOpenAutoFocus={event => {
              event.preventDefault();
              inspectedDialog.current?.focus();
            }} onCloseAutoFocus={event => {
              if (focusCanvasNode(inspected.id)) event.preventDefault();
            }} ref={inspectedDialog}>
            <p className="text-xs font-medium text-primary">{inspected.isRoot ? 'Node pusat' : nodeLabels[inspected.kind]}</p>
            <Dialog.Title className="break-words text-lg font-semibold">{inspected.label}</Dialog.Title>
            <NodePreview detail={inspected.detail} attachment={inspected.attachment}
              attachmentUrl={inspected.attachment && attachmentPath.replace('{id}', inspected.attachment.id)}
              imageSource={inspected.kind === 'EVIDENCE' ? inspected.sources.findLast(source => source.kind === 'evidence' || source.kind === 'message') : undefined}
              full />
            {inspected.isRoot && <p className="mt-2 text-sm text-muted-foreground">Isi node pusat mengikuti laporan awal.</p>}
            <div className="mt-4 flex justify-end">
              <Dialog.Close asChild><Button type="button" variant="outline" size="sm">Tutup</Button></Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      {editable && selection && <Dialog.Root open onOpenChange={open => { if (!open) closeEditor(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
          <Dialog.Content aria-describedby={undefined} ref={inspectedDialog} tabIndex={-1}
            onOpenAutoFocus={event => {
              if (!node) return;
              event.preventDefault();
              inspectedDialog.current?.focus();
            }} onCloseAutoFocus={event => {
              if (node && focusCanvasNode(node.id)) event.preventDefault();
            }}
            className="canvas-node-editor fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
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
        </>}
        {node && <p className="text-xs text-muted-foreground">Tekan Esc untuk kembali ke canvas. Tekan Delete saat node aktif untuk menghapusnya.</p>}
        {(formError || saveFailed) && <p role="alert" className="text-sm text-destructive">{formError || saveError || 'Perubahan belum tersimpan. Coba lagi.'}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={locked || deletedSelection}>{selection.type === 'node' ? 'Simpan node' : 'Simpan relasi'}</Button>
          <Button type="button" variant="ghost" onClick={closeEditor}>Batal</Button>
        </div>
      </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      <section className="overflow-hidden rounded-xl border bg-card">
        <h3 className="border-b px-4 py-3 font-semibold">Node ({visibleNodes.length})</h3>
        <ul className="divide-y">
          {visibleNodes.map(item => <li key={item.id} className="space-y-1 px-4 py-3">
            <p className="break-words text-sm font-medium">{item.label}</p>
            <p className="text-xs text-muted-foreground">{nodeLabels[item.kind]} · {statusLabels[item.status]}</p>
            {(item.sources.length > 0 || item.restrictedSources > 0) && <SourceList {...item} />}
              {editable && mayReview && <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={locked || item.status === 'approved'} onClick={() => void saveOperation({ type: 'review', target: 'node', id: item.id, status: 'approved' })}>Setujui</Button>
                <Button size="sm" variant="ghost" disabled={locked || item.status === 'clarification'} onClick={() => void saveOperation({ type: 'review', target: 'node', id: item.id, status: 'clarification' })}>Minta klarifikasi</Button>
              </div>}
            {editable && !item.isRoot && <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => setSelection({ type: 'node', id: item.id })} aria-label={'Ubah node ' + item.label}>Ubah</Button>
            </div>}
          </li>)}
        </ul>
      </section>
      <section className="overflow-hidden rounded-xl border bg-card">
        <h3 className="border-b px-4 py-3 font-semibold">Relasi ({visibleEdges.length})</h3>
        <ul className="divide-y">
          {visibleEdges.map(item => {
            const from = snapshot.nodes.find(node => node.id === item.from);
            const to = snapshot.nodes.find(node => node.id === item.to);
            return <li key={item.id} className="space-y-1 px-4 py-3">
              <p className="break-words text-sm font-medium">{from?.label} → {to?.label}</p>
              <p className="text-xs text-muted-foreground">{relationLabels[item.kind]} · {statusLabels[item.status]}</p>
              <p className="break-words text-sm">{item.rationale}</p>
              {(item.sources.length > 0 || item.restrictedSources > 0) && <SourceList {...item} />}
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

    <Label htmlFor="node-kind">Jenis node</Label>
    <NativeSelect id="node-kind" name="kind" className="w-full" value={kind} onChange={event => {
      const selected = nodeKinds.find(value => value === event.target.value);
      if (selected) setKind(selected);
    }}>
      {nodeKinds.map(value => <NativeSelectOption value={value} key={value}>{nodeLabels[value]}</NativeSelectOption>)}
    </NativeSelect>
    {kind !== 'OTHER' && <>
      <Label htmlFor="node-label">Nama node</Label>
      <Input id="node-label" name="label" maxLength={120} required defaultValue={node?.label ?? (sourceMessage?.photo ? 'Foto diskusi' : sourceMessage?.body.slice(0, 120))} />
    </>}
    <NodeDetailFields key={kind} kind={kind} detail={node?.kind === kind ? node.detail ?? (kind === 'OTHER' ? { text: node.label } : undefined)
        : kind === 'OTHER' && sourceMessage ? { text: sourceMessage.body.slice(0, 500) } : undefined}
      attachment={node?.kind === kind ? node.attachment : undefined}
      fromPhoto={sourceMessage?.photo || (node?.kind === kind && node.sources.some(source => source.kind === 'message' || source.kind === 'evidence'))} />
  </>;
}
