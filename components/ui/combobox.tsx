'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export type ComboboxOption = { value: string; label: string; detail?: string };

/**
 * Searchable single select in the spirit of select2: a select-like trigger opens a floating panel
 * with a search box and a keyboard-navigable list, so it never pushes the surrounding layout.
 */
export function Combobox({ id, value, onChange, options, placeholder = 'Pilih…', searchPlaceholder = 'Cari…', empty = 'Tidak ada yang cocok.',
  icon, invalid, clearable = true, limit = 60, className }: {
  id?: string; value: string; onChange(value: string): void; options: ComboboxOption[]; placeholder?: string; searchPlaceholder?: string;
  empty?: ReactNode; icon?: ReactNode; invalid?: boolean; clearable?: boolean; limit?: number; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selected = options.find(option => option.value === value);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = q ? options.filter(o => (o.label + ' ' + (o.detail ?? '')).toLowerCase().includes(q)) : options;
    return found.slice(0, limit);
  }, [options, query, limit]);

  function toggle(next: boolean) {
    setOpen(next);
    if (!next) return;
    const current = options.findIndex(o => o.value === value);
    setQuery(''); setActive(current >= 0 && current < limit ? current : 0);
  }
  function pick(option: ComboboxOption) { onChange(option.value); setOpen(false); }
  function move(index: number) {
    const next = Math.max(0, Math.min(matches.length - 1, index));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  }
  function onKey(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') { event.preventDefault(); move(active + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(active - 1); }
    else if (event.key === 'Home') { event.preventDefault(); move(0); }
    else if (event.key === 'End') { event.preventDefault(); move(matches.length - 1); }
    else if (event.key === 'Enter') { event.preventDefault(); if (matches[active]) pick(matches[active]); }
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <div className={cn('relative', className)}>
        <PopoverTrigger asChild>
          <button id={id} type="button" role="combobox" aria-expanded={open} aria-controls={listId} aria-invalid={invalid || undefined}
            className={cn('st-input flex items-center gap-2 text-left', !selected && 'text-muted-foreground', selected && clearable ? 'pr-16' : 'pr-9')}>
            {icon}
            <span className="min-w-0 truncate">{selected ? <><span className="text-foreground">{selected.label}</span>
              {selected.detail && <span className="text-muted-foreground"> · {selected.detail}</span>}</> : placeholder}</span>
            <ChevronsUpDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        {selected && clearable && (
          <button type="button" onClick={() => onChange('')} aria-label={'Hapus pilihan ' + selected.label}
            className="absolute inset-y-0 right-8 grid w-8 place-items-center text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <PopoverContent align="start" sideOffset={6} collisionPadding={12} onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).querySelector('input')?.focus(); }}
        className="w-[var(--radix-popover-trigger-width)] min-w-64 gap-0 overflow-hidden border p-0 shadow-xl">
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input value={query} onChange={event => { setQuery(event.target.value); setActive(0); listRef.current?.scrollTo({ top: 0 }); }} onKeyDown={onKey}
            placeholder={searchPlaceholder} aria-label={searchPlaceholder} aria-controls={listId} aria-activedescendant={matches[active] ? `${listId}-${active}` : undefined}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" autoComplete="off" />
        </div>
        <ul ref={listRef} id={listId} role="listbox" className="max-h-64 overflow-y-auto p-1">
          {matches.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{empty}</li>}
          {matches.map((option, index) => (
            <li key={option.value} id={`${listId}-${index}`} role="option" aria-selected={option.value === value}
              onMouseMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => pick(option)}
              className={cn('flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm', index === active && 'bg-muted')}>
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate', option.value === value && 'font-semibold')}>{option.label}</span>
                {option.detail && <span className="block truncate text-xs text-muted-foreground">{option.detail}</span>}
              </span>
              {option.value === value && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
            </li>
          ))}
        </ul>
        {query.trim() === '' && options.length > limit && <p className="border-t px-3 py-2 text-xs text-muted-foreground">Ketik untuk mencari di {options.length} pilihan.</p>}
      </PopoverContent>
    </Popover>
  );
}
