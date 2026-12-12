'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle, type ImperativePanelHandle } from 'react-resizable-panels';
import { Button } from '@/components/ui/button';

export function RoomPanels({canvas, chat, storageKey}: {canvas: ReactNode; chat: ReactNode; storageKey: string}) {
  const container = useRef<HTMLDivElement>(null);
  const panel = useRef<ImperativePanelHandle>(null);
  const preferred = useRef(400);
  const [width,setWidth] = useState(0);
  const [discussion,setDiscussion] = useState(false);
  const [folded,setFolded] = useState(false);
  useEffect(() => {
    if (!container.current) return;
    try { preferred.current = Math.max(320,Math.min(560,Number(localStorage.getItem(storageKey)) || 400)); } catch {}
    const observer = new ResizeObserver(([entry]) => {
      const available = entry.contentRect.width;
      setWidth(available);
      if (available >= 960 && !panel.current?.isCollapsed()) panel.current?.resize(preferred.current * 100 / available);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [storageKey]);
  const percent = (px:number) => width ? Math.min(85,px * 100 / width) : 35;
  const compact = width < 960;
  function preset(px:number) {
    panel.current?.expand();
    panel.current?.resize(percent(px));
    preferred.current = px;
    try { localStorage.setItem(storageKey,String(px)); } catch {}
  }
  return <div ref={container} className="min-w-0">
    {compact ? <div className="mb-3 flex gap-1">{['Canvas','Diskusi'].map((label,i) => <Button key={label} size="sm" variant={discussion === Boolean(i) ? 'secondary':'ghost'} aria-pressed={discussion === Boolean(i)} onClick={() => setDiscussion(Boolean(i))}>{label}</Button>)}</div>
    : <div className="mb-2 flex justify-end gap-1">{[['Sempit',320],['Normal',400],['Lebar',560]].map(([name,px]) => <Button key={name} size="sm" variant="ghost" onClick={() => preset(Number(px))}>{name}</Button>)}<Button variant="outline" size="sm" onClick={() => folded ? preset(preferred.current) : panel.current?.collapse()}>{folded?'Buka diskusi':'Lipat'}</Button></div>}
    <PanelGroup direction="horizontal" className={compact ? 'compact-room' : ''} data-discussion={discussion}>
      <Panel className="canvas-pane">{canvas}</Panel>
      <PanelResizeHandle disabled={compact} className="room-handle mx-1 w-1 rounded bg-border hover:bg-primary focus-visible:bg-primary" onDragging={dragging => {
        if (!dragging && width && !panel.current?.isCollapsed()) preset(Math.round((panel.current?.getSize() ?? 35)*width/100));
      }}/>
      <Panel ref={panel} className="discussion-pane" defaultSize={percent(400)} minSize={percent(320)} maxSize={percent(560)} collapsible collapsedSize={percent(52)} onCollapse={() => setFolded(true)} onExpand={() => setFolded(false)}>
        {folded && !compact && <button className="p-3 text-sm text-primary [writing-mode:vertical-rl]" onClick={() => preset(preferred.current)}>Buka diskusi</button>}
        <div hidden={folded && !compact} className="max-h-[82dvh] overflow-auto rounded-lg border bg-card p-4">{chat}</div>
      </Panel>
    </PanelGroup>
  </div>;
}
