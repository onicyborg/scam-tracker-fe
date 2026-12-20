'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, CircleCheck, CircleX, FileDown, MessageSquareReply, MessagesSquare, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/app/report-card';
import { Page, PageHeader } from '@/components/app/shell';
import { Button } from '@/components/ui/button';
import { Pagination, usePaging, type Paged } from '@/components/ui/pagination';
import { api, errorMessage, useApi } from '@/lib/api';
import { relative } from '@/lib/format';
import type { Notification } from '@/lib/types';
import { cn } from '@/lib/utils';

const icons: Record<string, typeof Bell> = {
  INTEL_PROPOSED: Sparkles, INTEL_APPROVED: CircleCheck, INTEL_REJECTED: CircleX, MESSAGE_REPLY: MessageSquareReply,
  MESSAGE_NEW: MessagesSquare, EXPORT_READY: FileDown, CONTENT_HIDDEN: ShieldAlert, FLAG_DECIDED: ShieldAlert, SUSPENDED: ShieldAlert, STAFF_ROLE: ShieldCheck,
};

export default function NotificationsPage() {
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const paging = usePaging(String(unreadOnly));
  const { data, error, reload } = useApi<Paged<Notification> & { unread: number }>(`/notifications?${unreadOnly ? 'unread=true&' : ''}${paging.query}`);
  async function readAll() { await api('/notifications/read', { body: { all: true } }).catch(() => undefined); await reload(); router.refresh(); }
  async function open(item: Notification) {
    if (!item.read) await api('/notifications/read', { body: { ids: [item.id] } }).catch(() => undefined);
    router.push(item.reportCode ? '/laporan/' + item.reportCode + (item.type.startsWith('MESSAGE') ? '?tab=diskusi' : item.type.startsWith('INTEL') ? '?tab=canvas' : '') : '/akun');
    router.refresh();
  }
  return (
    <Page>
      <PageHeader title="Notifikasi" description="Balasan diskusi, usulan informasi, keputusan, dan dokumen PDF yang siap diunduh."
        actions={!!data?.unread && <Button variant="outline" onClick={() => void readAll()}><CheckCheck className="size-4" /> Tandai semua dibaca</Button>} />
      <div id={paging.anchorId} className="mb-4 flex scroll-mt-20 gap-2">
        <Button size="sm" variant={!unreadOnly ? 'secondary' : 'ghost'} onClick={() => setUnreadOnly(false)}>Semua</Button>
        <Button size="sm" variant={unreadOnly ? 'secondary' : 'ghost'} onClick={() => setUnreadOnly(true)}>Belum dibaca{data?.unread ? ` (${data.unread})` : ''}</Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{errorMessage(error)}</p> : null}
      {data && !data.items.length && <EmptyState icon={Bell} title={unreadOnly ? 'Semua notifikasi sudah dibaca' : 'Belum ada notifikasi'}>Kabar terbaru tentang laporan dan diskusimu akan muncul di sini.</EmptyState>}
      {data && data.items.length > 0 && <ul className="st-card divide-y overflow-hidden">
        {data.items.map(item => {
          const Icon = icons[item.type] ?? Bell;
          return <li key={item.id}>
            <button type="button" onClick={() => void open(item)} className={cn('flex w-full gap-3 p-4 text-left hover:bg-muted', !item.read && 'bg-accent/40')}>
              <Icon className={cn('mt-0.5 size-5 shrink-0', item.read ? 'text-muted-foreground' : 'text-primary')} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{item.title}</span><span className="text-xs text-muted-foreground">{relative(item.createdAt)}</span></span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{item.body}</span>
              </span>
              {!item.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-warning" aria-label="Belum dibaca" />}
            </button>
          </li>;
        })}
      </ul>}
      {data && <Pagination className="mt-4" label="notifikasi" page={paging.page} pageSize={paging.pageSize} total={data.total} onPage={paging.setPage} onPageSize={paging.setPageSize} />}
      {!data && !error && <div className="h-64 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />}
      <p className="mt-4 text-xs text-muted-foreground"><Link className="underline" href="/akun">Kelola akun</Link></p>
    </Page>
  );
}
