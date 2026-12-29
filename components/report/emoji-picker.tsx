'use client';

import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Smile } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { emojiGroups, withRecent } from '@/lib/emoji';

const storageKey = 'st-emoji-recent';
const columns = 8;

function loadRecent(): string[] {
  try {
    const known = new Set(emojiGroups.flatMap(group => group.emoji));
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter(item => known.has(item)) : [];
  } catch { return []; }
}

/** Emoji button for the message composer. It stays open so several emoji can be picked in a row, like WhatsApp Web. */
export function EmojiPicker({ input, onChange }: { input: RefObject<HTMLTextAreaElement | null>; onChange(value: string): void }) {
  const [open, setOpen] = useState(false);
  function pick(emoji: string) {
    const element = input.current;
    if (!element) return;
    const { selectionStart: start, selectionEnd: end } = element;
    // Script edits skip maxLength, so check it here.
    if (element.value.length - (end - start) + emoji.length > element.maxLength) return;
    // setRangeText keeps the caret behind the emoji; React then sees the same value and leaves the field alone.
    element.setRangeText(emoji, start, end, 'end');
    onChange(element.value);
    try { localStorage.setItem(storageKey, JSON.stringify(withRecent(loadRecent(), emoji))); } catch { /* storage blocked: only "recent" is lost */ }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger title="Pilih emoji"
        className="grid size-11 shrink-0 place-items-center rounded-lg border text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary data-[state=open]:border-primary data-[state=open]:text-primary">
        <Smile className="size-4" /><span className="sr-only">Pilih emoji</span>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={8} collisionPadding={8} aria-label="Pilih emoji"
        className="w-[min(22rem,calc(100vw-1rem))] gap-0 overflow-hidden p-0 motion-reduce:animate-none"
        onCloseAutoFocus={event => {
          // Back to typing after picking; on touch screens that would pop the keyboard up, so leave focus on the button.
          if (window.matchMedia('(pointer: coarse)').matches) return;
          event.preventDefault();
          input.current?.focus();
        }}>
        <EmojiPanel onPick={pick} />
      </PopoverContent>
    </Popover>
  );
}

function EmojiPanel({ onPick }: { onPick(emoji: string): void }) {
  // Read once per opening, so the grid does not shift under the pointer while picking.
  const [recent] = useState(loadRecent);
  const list = useRef<HTMLDivElement>(null);
  const groups = recent.length ? [{ id: 'terakhir', label: 'Terakhir dipakai', icon: '🕘', emoji: recent }, ...emojiGroups] : emojiGroups;

  function jump(id: string) {
    const section = list.current?.querySelector<HTMLElement>(`[data-group="${id}"]`);
    if (section && list.current) list.current.scrollTop = section.offsetTop;
  }
  function arrows(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
    if (!step) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    buttons[Math.min(buttons.length - 1, Math.max(0, at + step))].focus();
  }

  return <>
    <div className="flex border-b p-1" role="group" aria-label="Kategori emoji">
      {groups.map(group => <button key={group.id} type="button" onClick={() => jump(group.id)} title={group.label} aria-label={group.label}
        className="grid h-10 flex-1 place-items-center rounded-md text-lg hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"><span aria-hidden="true">{group.icon}</span></button>)}
    </div>
    <div ref={list} onKeyDown={arrows} className="relative h-[min(16rem,calc(var(--radix-popover-content-available-height)-3.5rem))] overflow-y-auto overscroll-contain px-2 pb-2">
      {groups.map(group => <section key={group.id} data-group={group.id} aria-label={group.label}>
        <h3 className="px-1 pt-2.5 pb-1 text-xs font-medium text-muted-foreground">{group.label}</h3>
        <div className="grid grid-cols-8">
          {/* One tab stop per category; arrow keys move between emoji. */}
          {group.emoji.map((emoji, at) => <button key={emoji} type="button" tabIndex={at ? -1 : 0} onClick={() => onPick(emoji)}
            className="grid h-10 place-items-center rounded-md text-2xl leading-none hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">{emoji}</button>)}
        </div>
      </section>)}
    </div>
  </>;
}
