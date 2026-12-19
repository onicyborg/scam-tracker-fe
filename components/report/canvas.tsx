'use client';

import { BaseEdge, Background, Controls, EdgeLabelRenderer, Handle, MarkerType, Position, ReactFlow, getSmoothStepPath, useNodesState,
  type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { CircleCheck, CircleX, CornerDownRight, Flag, HelpCircle, LayoutGrid, ListTree, Move, Network, Plus, Trash2, X } from 'lucide-react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { Lightbox, isMedia } from '@/components/ui/lightbox';
import { KindDetails } from './intel-details';
import { sileo } from 'sileo';
import { Avatar, PersonaName } from '@/components/app/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { api, errorMessage } from '@/lib/api';
import { formatTime } from '@/lib/format';
import type { IntelItem, ReportDetail } from '@/lib/types';
import { cn } from '@/lib/utils';
import { kindLabel, kindMeta, SOURCE_ROOT_LABEL, statusText } from './kinds';
import { SlideIndicator } from '@/components/motion/slide-indicator';

const W = 248, H = 92, GAP_X = 230, GAP_Y = 34;

/** Tidy left-to-right tree: leaves stack vertically, parents sit centred on their children. */
function layout(items: IntelItem[]) {
  const children = new Map<string | null, IntelItem[]>();
  for (const item of items) children.set(item.parentId, [...(children.get(item.parentId) ?? []), item]);
  const pos = new Map<string, { x: number; y: number }>();
  let cursor = 0;
  const place = (item: IntelItem, depth: number): number => {
    const kids = children.get(item.id) ?? [];
    let y: number;
    if (!kids.length) { y = cursor; cursor += H + GAP_Y; }
    else { const ys = kids.map(kid => place(kid, depth + 1)); y = (ys[0] + ys[ys.length - 1]) / 2; }
    pos.set(item.id, { x: depth * (W + GAP_X), y });
    return y;
  };
  for (const root of children.get(null) ?? []) place(root, 0);
  return pos;
}

type InfoData = { item: IntelItem; rootLabel?: string };
const InfoNode = memo(function InfoNode({ data, selected }: NodeProps<Node<InfoData>>) {
  const { item, rootLabel } = data;
  const meta = kindMeta[item.kind] ?? kindMeta.NOTE;
  const Icon = meta.icon;
  const root = item.kind === 'REPORT';
  return (
    <div className={cn('st-info-node', root && 'is-root', item.status === 'PROPOSED' && 'is-proposed', item.status === 'REJECTED' && 'is-rejected', selected && 'is-selected')}
      style={{ ['--kind' as string]: meta.color }}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wide" style={{ color: meta.color }}>
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />{kindLabel(item.kind, rootLabel)}
        </span>
        {item.status !== 'APPROVED' && <span className="st-chip !min-h-5 !px-1.5 !text-[0.65rem]" data-tone={item.status === 'PROPOSED' ? 'warning' : 'danger'}>{statusText[item.status]}</span>}
      </div>
      <p className={cn('mt-1 line-clamp-2 font-semibold leading-snug', root ? 'text-[0.95rem]' : 'font-mono text-[0.85rem]')}>
        {item.providerLabel && <span className="font-sans font-normal text-muted-foreground">{item.providerLabel} · </span>}{item.label}
      </p>
      {!root && <p className="mt-1 truncate text-[0.7rem] text-muted-foreground">oleh @{item.author.alias}</p>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
});

type FlowData = { relation?: string | null; proposed: boolean; active: boolean; dimmed: boolean; moving: boolean };
/**
 * Bends right after the source, so the long horizontal run ends at the target and the relation label sits on it,
 * in the gap between columns instead of under a box. The active path shows a dash flow and a dot travelling to the child.
 */
const FlowEdge = memo(function FlowEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data }: EdgeProps<Edge<FlowData>>) {
  const bend = sourceX + Math.min(32, Math.max(12, (targetX - sourceX) / 6));
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, centerX: bend, borderRadius: 14 });
  const labelX = (bend + targetX) / 2;
  return (
    <g className={cn('st-flow-edge', data?.proposed && 'is-proposed', data?.active && 'is-active', data?.dimmed && 'is-dimmed')}>
      {data?.active && <path d={path} className="st-flow-glow" />}
      <BaseEdge id={id} path={path} markerEnd={markerEnd} />
      {data?.active && data.moving && <circle r="3.5" className="st-flow-dot"><animateMotion dur="1.4s" repeatCount="indefinite" path={path} /></circle>}
      {data?.relation && <EdgeLabelRenderer>
        <div className={cn('st-flow-label nodrag nopan', data.active && 'is-active', data.dimmed && 'is-dimmed')}
          style={{ transform: `translate(-50%, -100%) translate(${labelX}px, ${targetY - 6}px)`, maxWidth: Math.max(90, targetX - bend - 24) }}>
          {data.relation}
        </div>
      </EdgeLabelRenderer>}
    </g>
  );
});
const nodeTypes = { info: InfoNode };
const edgeTypes = { flow: FlowEdge };
const savedKey = (code: string) => 'scamtracker:canvas:' + code;
function savedPositions(code: string): Record<string, { x: number; y: number }> {
  try { return JSON.parse(localStorage.getItem(savedKey(code)) ?? '{}'); } catch { return {}; }
}

export function IntelCanvas({ report, viewerId, onAdd, onChanged, onFlag }: {
  report: ReportDetail; viewerId?: string; onAdd(parentId?: string): void; onChanged(): void; onFlag(item: IntelItem): void;
}) {
  const rootLabel = report.kind === 'PUBLIC_SOURCE' ? SOURCE_ROOT_LABEL : undefined;
  const [selectedId, setSelectedId] = useState<string>();
  const [showRejected, setShowRejected] = useState(false);
  const [view, setView] = useState<'canvas' | 'list'>('canvas');
  const [explain, setExplain] = useState(false);
  const items = useMemo(() => report.intel.filter(item => showRejected || item.status !== 'REJECTED'), [report.intel, showRejected]);
  const visible = useMemo(() => { // drop orphans whose parent is filtered out
    const ids = new Set(items.map(i => i.id));
    return items.filter(item => !item.parentId || ids.has(item.parentId));
  }, [items]);
  const selected = report.intel.find(item => item.id === selectedId);
  const proposals = report.intel.filter(item => item.status === 'PROPOSED' && !item.hidden).length;

  const [viewing, setViewing] = useState<string>();
  const attachment = report.intel.find(item => item.id === viewing);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="st-tabs !inline-flex" role="tablist" aria-label="Tampilan">
            <SlideIndicator />
            <button type="button" role="tab" aria-selected={view === 'canvas'} onClick={() => setView('canvas')}><Network className="size-4" /> Canvas</button>
            <button type="button" role="tab" aria-selected={view === 'list'} onClick={() => setView('list')}><ListTree className="size-4" /> Daftar</button>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setExplain(true)}><HelpCircle className="size-4" /> Apa itu informasi?</Button>
          {report.intel.some(item => item.status === 'REJECTED') && <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={showRejected} onChange={event => setShowRejected(event.target.checked)} /> Tampilkan yang ditolak
          </label>}
        </div>
        <Button onClick={() => onAdd(selected && selected.status !== 'REJECTED' ? selected.id : undefined)}><Plus className="size-4" /> Tambah informasi</Button>
      </div>
      {proposals > 0 && report.viewer.canDecide && <p className="rounded-lg border border-warning/40 bg-warning-surface px-3 py-2 text-sm">
        {proposals} usulan menunggu keputusanmu. Klik kotak bergaris putus-putus untuk menyetujui atau menolak.
      </p>}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        {view === 'canvas' ? (
          <Graph code={report.code} items={visible} selectedId={selectedId} rootLabel={rootLabel} onSelect={setSelectedId} />
        ) : <TreeList items={visible} selectedId={selectedId} rootLabel={rootLabel} onSelect={setSelectedId} />}
        <aside className="st-card h-fit p-4" aria-live="polite">
          {selected ? <Details item={selected} report={report} viewerId={viewerId} onClose={() => setSelectedId(undefined)} onAdd={onAdd} onChanged={onChanged} onFlag={onFlag} onView={() => setViewing(selected.id)} />
            : <Legend />}
        </aside>
      </div>
      {attachment?.attachment && isMedia(attachment.attachment) && <Lightbox files={[attachment.attachment]}
        index={0} onIndexChange={() => undefined} onClose={() => setViewing(undefined)} />}
      <Dialog open={explain} onOpenChange={setExplain} title="Apa itu informasi di canvas?" description="Canvas adalah peta petunjuk tentang pelaku dalam satu laporan.">
        <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p><strong className="text-foreground">Informasi</strong> adalah satu kepingan petunjuk: nomor rekening, nomor WhatsApp, akun media sosial, lokasi, atau bukti.</p>
          <p>Setiap informasi <strong className="text-foreground">terhubung</strong> ke informasi lain dengan keterangan hubungan, misalnya “dana dari rekening ini dipindahkan ke e-wallet itu”. Kotak paling kiri adalah laporannya sendiri.</p>
          <p>Pengguna terverifikasi bisa <strong className="text-foreground">mengusulkan</strong> informasi baru. Usulan tampil dengan garis putus-putus sampai pelapor atau moderator menyetujuinya.</p>
          <p>Nomor di canvas ikut dicocokkan oleh fitur <strong className="text-foreground">Cek tujuan</strong>, sehingga orang lain bisa menemukan laporan ini sebelum mentransfer.</p>
        </div>
      </Dialog>
    </div>
  );
}

/**
 * The React Flow view in its own memoised component: dragging updates only this subtree, not the toolbar or detail panel.
 * Edge highlight effects pause while a box is being dragged so each frame stays cheap.
 */
const Graph = memo(function Graph({ code, items, selectedId, rootLabel, onSelect }: { code: string; items: IntelItem[]; selectedId?: string; rootLabel?: string; onSelect(id?: string): void }) {
  const reduced = usePrefersReducedMotion();
  const [hoveredId, setHoveredId] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<InfoData>>([]);

  // Keep positions the user dragged (saved per report on this device); new information gets its tidy-layout spot.
  useEffect(() => {
    const pos = layout(items);
    const saved = savedPositions(code);
    setNodes(current => {
      const known = new Map(current.map(node => [node.id, node]));
      return items.map(item => ({
        id: item.id, type: 'info', data: { item, rootLabel }, connectable: false, selected: item.id === selectedId,
        position: known.get(item.id)?.position ?? saved[item.id] ?? pos.get(item.id) ?? { x: 0, y: 0 },
        ariaLabel: kindLabel(item.kind, rootLabel) + ' ' + item.label,
      }));
    });
  }, [items, code, setNodes, selectedId, rootLabel]);

  const activeId = dragging ? undefined : hoveredId ?? selectedId;
  const edges = useMemo<Edge<FlowData>[]>(() => items.filter(item => item.parentId).map(item => {
    const active = !!activeId && (item.id === activeId || item.parentId === activeId);
    return {
      id: 'e' + item.id, source: item.parentId!, target: item.id, type: 'flow', zIndex: active ? 1 : 0,
      data: { relation: item.relation, proposed: item.status === 'PROPOSED', active, dimmed: !!activeId && !active, moving: !reduced },
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: active ? 'var(--primary)' : item.status === 'PROPOSED' ? 'var(--warning)' : '#3b6476' },
    };
  }), [items, activeId, reduced]);

  const tidy = useCallback(() => {
    localStorage.removeItem(savedKey(code));
    const pos = layout(items);
    setNodes(current => current.map(node => ({ ...node, position: pos.get(node.id) ?? node.position })));
  }, [code, items, setNodes]);
  const handlers = useMemo(() => ({
    onNodeClick: (_: unknown, node: Node) => onSelect(node.id),
    onPaneClick: () => onSelect(undefined),
    onNodeMouseEnter: (_: unknown, node: Node) => setHoveredId(node.id),
    onNodeMouseLeave: () => setHoveredId(undefined),
    onNodeDragStart: () => setDragging(true),
    onNodeDragStop: (_: unknown, _node: Node, dragged: Node[]) => {
      setDragging(false);
      localStorage.setItem(savedKey(code), JSON.stringify({ ...savedPositions(code), ...Object.fromEntries(dragged.map(n => [n.id, n.position])) }));
    },
  }), [code, onSelect]);

  return (
    <div className={cn('st-canvas relative h-[min(68dvh,640px)] min-h-[420px] overflow-hidden rounded-xl border', dragging && 'is-dragging')}>
      {nodes.length > 0 && <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onNodesChange} colorMode="dark"
        fitView fitViewOptions={fitViewOptions} minZoom={0.25} maxZoom={1.6} nodesConnectable={false} edgesFocusable={false} elementsSelectable
        proOptions={proOptions} {...handlers}>
        <Background gap={22} size={1.2} color="var(--grid-dot)" />
        <Controls showInteractive={false} position="bottom-left" />
      </ReactFlow>}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs text-muted-foreground sm:flex"><Move className="size-3.5" /> Seret kotak untuk mengatur posisi</span>
        <Button size="sm" variant="outline" className="bg-card" onClick={tidy}><LayoutGrid className="size-4" /> Rapikan</Button>
      </div>
    </div>
  );
});
const fitViewOptions = { padding: 0.2, maxZoom: 1.1 };
const proOptions = { hideAttribution: true };

function Legend() {
  return <div className="space-y-3 text-sm">
    <p className="font-semibold">Cara membaca canvas</p>
    <ul className="space-y-2.5 text-muted-foreground">
      <li className="flex gap-2"><span className="mt-1 h-3 w-5 shrink-0 rounded border-2 border-primary" />Kotak bergaris penuh: informasi yang sudah disetujui.</li>
      <li className="flex gap-2"><span className="mt-1 h-3 w-5 shrink-0 rounded border-2 border-dashed border-warning" />Garis putus-putus: usulan yang menunggu persetujuan.</li>
      <li className="flex gap-2"><CornerDownRight className="mt-0.5 size-4 shrink-0 text-primary" />Panah menunjukkan hubungan; keterangannya tertulis di garis.</li>
      <li className="flex gap-2"><Move className="mt-0.5 size-4 shrink-0 text-primary" />Arahkan kursor atau klik kotak untuk melihat alurnya. Kotak bisa diseret; posisinya tersimpan di perangkat ini.</li>
    </ul>
    <p className="text-muted-foreground">Klik salah satu kotak untuk melihat detail, menambah informasi terkait, atau meninjau usulan.</p>
  </div>;
}

function TreeList({ items, selectedId, rootLabel, onSelect }: { items: IntelItem[]; selectedId?: string; rootLabel?: string; onSelect(id: string): void }) {
  const children = new Map<string | null, IntelItem[]>();
  for (const item of items) children.set(item.parentId, [...(children.get(item.parentId) ?? []), item]);
  const render = (parent: string | null, depth: number): React.ReactNode => {
    const list = children.get(parent);
    if (!list) return null;
    return <ul className={cn(depth > 0 && 'ml-4 border-l pl-3')}>{list.map(item => {
      const meta = kindMeta[item.kind] ?? kindMeta.NOTE;
      return <li key={item.id} className="py-1">
        <button type="button" onClick={() => onSelect(item.id)} aria-pressed={selectedId === item.id}
          className={cn('w-full rounded-lg border px-3 py-2 text-left hover:border-primary/60', selectedId === item.id && 'border-primary bg-accent/40', item.status === 'PROPOSED' && 'border-dashed border-warning/60')}>
          <span className="flex flex-wrap items-center gap-2 text-xs" style={{ color: meta.color }}><meta.icon className="size-3.5" />{kindLabel(item.kind, rootLabel)}
            {item.status !== 'APPROVED' && <span className="st-chip !min-h-5" data-tone={item.status === 'PROPOSED' ? 'warning' : 'danger'}>{statusText[item.status]}</span>}</span>
          <span className="mt-0.5 block font-medium">{item.providerLabel ? item.providerLabel + ' · ' : ''}{item.label}</span>
          {item.relation && <span className="block text-xs text-muted-foreground">↳ {item.relation}</span>}
        </button>
        {render(item.id, depth + 1)}
      </li>;
    })}</ul>;
  };
  return <div className="st-card max-h-[68dvh] overflow-y-auto p-3">{render(null, 0)}</div>;
}

function Details({ item, report, viewerId, onClose, onAdd, onChanged, onFlag, onView }: {
  item: IntelItem; report: ReportDetail; viewerId?: string; onClose(): void; onAdd(parentId?: string): void; onChanged(): void; onFlag(item: IntelItem): void; onView(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const meta = kindMeta[item.kind] ?? kindMeta.NOTE;
  const parent = report.intel.find(other => other.id === item.parentId);
  const mine = !!viewerId && item.author.publicId === viewerId;

  async function act(run: () => Promise<unknown>, success: string) {
    setBusy(true);
    try { await run(); sileo.success({ title: success }); onChanged(); }
    catch (cause) { sileo.error({ title: 'Belum berhasil', description: errorMessage(cause) }); }
    finally { setBusy(false); setRejecting(false); }
  }
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold" style={{ color: meta.color }}><meta.icon className="size-4" />{kindLabel(item.kind, report.kind === 'PUBLIC_SOURCE' ? SOURCE_ROOT_LABEL : undefined)}</span>
        <button type="button" onClick={onClose} className="grid size-8 place-items-center rounded-md hover:bg-muted" aria-label="Tutup detail"><X className="size-4" /></button>
      </div>
      <div>
        <p className="break-words font-mono text-base font-semibold">{item.providerLabel ? item.providerLabel + ' · ' : ''}{item.label}</p>
        {item.district && <p className="text-muted-foreground">{item.district.province}</p>}
        <span className="st-chip mt-2" data-tone={item.status === 'APPROVED' ? 'primary' : item.status === 'PROPOSED' ? 'warning' : 'danger'}>{statusText[item.status]}</span>
        {item.hidden && <span className="st-chip ml-2" data-tone="danger">Disembunyikan</span>}
      </div>
      {parent && <div className="rounded-lg border bg-background/50 p-3">
        <p className="text-xs text-muted-foreground">Terhubung ke</p>
        <p className="font-medium">{kindLabel(parent.kind, report.kind === 'PUBLIC_SOURCE' ? SOURCE_ROOT_LABEL : undefined)}: {parent.label}</p>
        {item.relation && <p className="mt-1 text-muted-foreground">↳ {item.relation}</p>}
      </div>}
      {item.kind !== 'REPORT' && <KindDetails item={item} signedIn={report.viewer.signedIn} onView={onView} />}
      {item.note && <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 leading-relaxed">{item.note}</p>}
      {item.decisionNote && <p className="text-muted-foreground">Catatan keputusan: {item.decisionNote}</p>}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Avatar persona={item.author} size={22} className="rounded" /><span>Ditambahkan <PersonaName persona={item.author} /> · {formatTime(item.createdAt)}</span>
      </div>
      {item.kind !== 'REPORT' && item.status === 'PROPOSED' && report.viewer.canDecide && !rejecting && <div className="grid grid-cols-2 gap-2">
        <Button disabled={busy} onClick={() => void act(() => api(`/intel/${item.id}/decision`, { body: { decision: 'APPROVE' } }), 'Usulan disetujui')}><CircleCheck className="size-4" /> Setujui</Button>
        <Button disabled={busy} variant="outline" onClick={() => setRejecting(true)}><CircleX className="size-4" /> Tolak</Button>
      </div>}
      {rejecting && <form className="space-y-2" onSubmit={event => { event.preventDefault(); void act(() => api(`/intel/${item.id}/decision`, { body: { decision: 'REJECT', note } }), 'Usulan ditolak'); }}>
        <label htmlFor="reject-note" className="st-label">Alasan penolakan</label>
        <textarea id="reject-note" className="st-textarea !min-h-20" required maxLength={500} value={note} onChange={event => setNote(event.target.value)} />
        <div className="flex gap-2"><Button type="submit" disabled={busy} variant="destructive">Tolak usulan</Button><Button type="button" variant="ghost" onClick={() => setRejecting(false)}>Batal</Button></div>
      </form>}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {item.status !== 'REJECTED' && !item.hidden && <Button size="sm" variant="outline" onClick={() => onAdd(item.id)}><Plus className="size-4" /> Tambah informasi terkait</Button>}
        {mine && (item.status === 'PROPOSED' || (report.kind === 'PUBLIC_SOURCE' && item.status === 'APPROVED')) && <RetractButton item={item} onChanged={onChanged} />}
        {item.kind !== 'REPORT' && report.viewer.signedIn && <Button size="sm" variant="ghost" onClick={() => onFlag(item)}><Flag className="size-4" /> Laporkan</Button>}
      </div>
    </div>
  );
}

function RetractButton({ item, onChanged }: { item: IntelItem; onChanged(): void }) {
  const [busy, setBusy] = useState(false);
  const live = item.status === 'APPROVED';
  return <Button size="sm" variant="ghost" disabled={busy} title={live ? 'Hanya untuk informasi milikmu' : 'Hanya untuk usulan milikmu'} onClick={async () => {
    if (live && !window.confirm('Tarik informasi ini dari canvas? Informasi akan dihapus untuk semua orang.')) return;
    setBusy(true);
    try { await api('/intel/' + item.id, { method: 'DELETE' }); sileo.success({ title: live ? 'Informasi ditarik' : 'Usulan ditarik' }); onChanged(); }
    catch (cause) { sileo.error({ title: 'Belum berhasil', description: errorMessage(cause) }); }
    finally { setBusy(false); }
  }}><Trash2 className="size-4" /> {live ? 'Tarik informasi' : 'Tarik usulan'}</Button>;
}
