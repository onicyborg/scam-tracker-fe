'use client';

import { useState } from 'react';
import { format, isAfter, isBefore, isValid, parse, startOfDay } from 'date-fns';
import { id as indonesian } from 'react-day-picker/locale';
import { CalendarDays, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

const toDate = (value: string) => {
  const date = parse(value, 'yyyy-MM-dd', new Date());
  return value && isValid(date) ? date : undefined;
};
const toValue = (date: Date) => format(date, 'yyyy-MM-dd');

/**
 * Custom date field. Keeps the same contract as <input type="date">: the value is "YYYY-MM-DD" or "".
 * A visually hidden input keeps native `required` validation working inside forms.
 */
export function DatePicker({ id, value, onChange, min, max, required, invalid, placeholder = 'Pilih tanggal', yearNavigation, className }: {
  id: string;
  value: string;
  onChange(value: string): void;
  min?: Date;
  max?: Date;
  required?: boolean;
  invalid?: boolean;
  placeholder?: string;
  /** Show month and year dropdowns, useful for dates far in the past such as a birth date. */
  yearNavigation?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  const today = new Date();
  const todayAllowed = (!max || !isAfter(startOfDay(today), max)) && (!min || !isBefore(today, startOfDay(min)));
  const pick = (date: Date | undefined) => { onChange(date ? toValue(date) : ''); if (date) setOpen(false); };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn('relative', className)}>
        <PopoverTrigger asChild>
          <button id={id} type="button" aria-haspopup="dialog"
            className={cn('st-input flex items-center gap-2 text-left', !selected && 'text-muted-foreground', selected && !required && 'pr-10', invalid && '!border-destructive')}>
            <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{selected ? format(selected, 'EEEE, d MMMM yyyy', { locale: indonesian }) : placeholder}</span>
          </button>
        </PopoverTrigger>
        {selected && !required && (
          <button type="button" onClick={() => onChange('')} aria-label="Hapus tanggal"
            className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
        {required && (
          <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => undefined}
            onFocus={() => setOpen(true)} className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0" />
        )}
      </div>
      <PopoverContent align="start" className="w-auto overflow-hidden border p-0 shadow-xl">
        <Calendar className="[--cell-size:--spacing(9)]" mode="single" locale={indonesian} weekStartsOn={1} selected={selected} onSelect={pick}
          defaultMonth={selected ?? (max && max < today ? max : today)}
          disabled={[...(max ? [{ after: max }] : []), ...(min ? [{ before: min }] : [])]}
          startMonth={min} endMonth={max}
          captionLayout={yearNavigation ? 'dropdown' : 'label'} autoFocus />
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
          {todayAllowed
            ? <button type="button" onClick={() => pick(today)} className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted">Hari ini</button>
            : <span />}
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted">Tutup</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
