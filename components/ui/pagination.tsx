'use client';

import { useId, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Same choices the API accepts (`pageSize` = 10, 20 or 50). */
export const pageSizes = [10, 20, 50] as const;

export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

/**
 * Page state for a list. The page goes back to 1 whenever `resetKey` (the filters) changes,
 * and changing the page brings the top of the list back into view.
 */
export function usePaging(resetKey: string, initialSize: number = 20) {
  const [state, setState] = useState({ key: resetKey, page: 1, pageSize: initialSize });
  const anchorId = 'list-' + useId().replace(/:/g, '');
  const page = state.key === resetKey ? state.page : 1;
  const show = () => document.getElementById(anchorId)?.scrollIntoView({ block: 'start' });
  return {
    page, pageSize: state.pageSize, anchorId,
    query: `page=${page}&pageSize=${state.pageSize}`,
    setPage(next: number) { setState(s => ({ ...s, key: resetKey, page: next })); show(); },
    setPageSize(next: number) { setState({ key: resetKey, page: 1, pageSize: next }); show(); },
  };
}

/** Page numbers to show: first, last, and two around the current page, with gaps as null. */
function pageList(page: number, last: number): (number | null)[] {
  const wanted = new Set([1, last, page - 1, page, page + 1].filter(n => n >= 1 && n <= last));
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? [null, n] : [n]));
}

export function Pagination({ page, pageSize, total, onPage, onPageSize, label = 'data', className }: {
  page: number; pageSize: number; total: number; onPage(page: number): void; onPageSize(size: number): void; label?: string; className?: string;
}) {
  if (!total) return null;
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = Math.min(total, (page - 1) * pageSize + 1);
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label={'Halaman ' + label} className={cn('flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
        <span aria-live="polite">{from > to ? `0 dari ${total} ${label}` : `${from}–${to} dari ${total} ${label}`}</span>
        <label className="flex items-center gap-2">
          <span>Per halaman</span>
          <select className="st-select !min-h-9 !h-9 !w-20 !py-0 text-sm" value={pageSize} onChange={e => onPageSize(Number(e.target.value))}>
            {pageSizes.map(size => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      {last > 1 && <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Halaman sebelumnya"><ChevronLeft className="size-4" /></Button>
        {pageList(page, last).map((n, i) => n === null
          ? <span key={'gap' + i} className="px-1.5 text-muted-foreground" aria-hidden="true">…</span>
          : <Button key={n} size="sm" variant={n === page ? 'default' : 'ghost'} className="min-w-8 tabular-nums" aria-current={n === page ? 'page' : undefined}
            aria-label={'Halaman ' + n} onClick={() => n !== page && onPage(n)}>{n}</Button>)}
        <Button size="sm" variant="outline" disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Halaman berikutnya"><ChevronRight className="size-4" /></Button>
      </div>}
    </nav>
  );
}
