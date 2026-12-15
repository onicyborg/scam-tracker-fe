'use client';

import { Dialog as Primitive } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Dialog({ open, onOpenChange, title, description, children, className, wide }: {
  open: boolean; onOpenChange(open: boolean): void; title: string; description?: ReactNode; children: ReactNode; className?: string; wide?: boolean;
}) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className="st-dialog-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Primitive.Content className={cn('st-dialog fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-5 shadow-2xl sm:p-6',
          wide ? 'max-w-2xl' : 'max-w-lg', className)}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Primitive.Title className="text-lg font-semibold leading-tight">{title}</Primitive.Title>
              {description ? <Primitive.Description className="mt-1 text-sm text-muted-foreground">{description}</Primitive.Description>
                : <Primitive.Description className="sr-only">{title}</Primitive.Description>}
            </div>
            <Primitive.Close className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Tutup">
              <X className="size-4" />
            </Primitive.Close>
          </div>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
