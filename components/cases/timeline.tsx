'use client';

import { format, parseISO } from 'date-fns';
import { id as indonesian } from 'date-fns/locale';
import { CalendarDays, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CaseEvent } from '@/contracts/cases-v1';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { displayDay, type Snapshot } from './api';
import type { SaveCase } from './canvas';
import { SourceField, SourceList, sourceFrom } from './source-fields';

const precisionLabels = { exact: 'Tanggal pasti', estimated: 'Perkiraan', unknown: 'Tanggal belum diketahui' };

function EventEditor({ item, closed, locked, save }: {
  item?: CaseEvent; closed(): void; locked: boolean; save: SaveCase;
}) {
  const [precision, setPrecision] = useState<CaseEvent['precision']>(item?.precision ?? 'exact');
  const [date, setDate] = useState(item?.date ?? '');
  const [dateOpen, setDateOpen] = useState(false);
  const [replaceSource, setReplaceSource] = useState(false);
  const currentDate = date ? parseISO(date) : undefined;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (await save('/events' + (item ? '/' + item.id : ''), item ? 'PATCH' : 'POST', {
      event: {
        title: data.get('title'), description: data.get('description'),
        precision, date: precision === 'unknown' ? null : date,
        ...(!item || replaceSource ? { sources: sourceFrom(data) } : {}),
      },
    })) closed();
  }
  return <form onSubmit={submit} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
    <h3 className="font-semibold sm:col-span-2">{item ? 'Ubah kejadian' : 'Kejadian baru'}</h3>
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor="event-title">Nama kejadian</Label>
      <Input id="event-title" name="title" required maxLength={120} defaultValue={item?.title} />
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="event-precision">Kepastian tanggal</Label>
      <NativeSelect id="event-precision" value={precision} onChange={event => setPrecision(event.target.value as CaseEvent['precision'])} className="w-full">
        {Object.entries(precisionLabels).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
      </NativeSelect>
    </div>
    {precision !== 'unknown' && <div className="space-y-1.5">
      <Label htmlFor="event-date">Tanggal kejadian</Label>
      <Popover open={dateOpen} onOpenChange={setDateOpen}>
        <PopoverTrigger asChild><Button id="event-date" type="button" variant="outline" className="w-full justify-start">
          <CalendarDays aria-hidden="true" /> {date ? displayDay(date) : 'Pilih tanggal'}
        </Button></PopoverTrigger>
        <PopoverContent align="start" aria-label="Pilih tanggal kejadian" className="w-auto max-w-[calc(100vw-1rem)] p-0 motion-reduce:animate-none">
          <Calendar mode="single" required locale={indonesian} autoFocus selected={currentDate} defaultMonth={currentDate}
            onSelect={value => { setDate(format(value, 'yyyy-MM-dd')); setDateOpen(false); }} />
        </PopoverContent>
      </Popover>
    </div>}
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor="event-description">Keterangan (opsional)</Label>
      <Textarea id="event-description" name="description" maxLength={2000} defaultValue={item?.description} />
    </div>
    <div className="space-y-2 sm:col-span-2">
      {item && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={replaceSource} onChange={event => setReplaceSource(event.target.checked)} /> Ganti rujukan sumber
      </label>}
      {(!item || replaceSource) && <SourceField required />}
    </div>
    <div className="flex flex-wrap gap-2 sm:col-span-2">
      <Button disabled={locked || (precision !== 'unknown' && !date)} type="submit">Simpan kejadian</Button>
      <Button type="button" variant="ghost" onClick={closed}>Batal</Button>
    </div>
  </form>;
}

export function CaseTimeline({ snapshot, editable, locked, save }: {
  snapshot: Snapshot; editable: boolean; locked: boolean; save: SaveCase;
}) {
  const [selection, setSelection] = useState<string>();
  const item = snapshot.events.find(event => event.id === selection);
  const gone = selection !== undefined && selection !== 'new' && !item;
  return <section className="mx-auto max-w-4xl space-y-4">
    <header className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-lg font-semibold">Kronologi kejadian</h2>
        <p className="text-sm text-muted-foreground">Tinjau urutan kejadian dan kepastian tiap tanggal.</p></div>
      {editable && <Button type="button" onClick={() => setSelection('new')}><Plus aria-hidden="true" /> Kejadian</Button>}
    </header>
    {editable && selection && (gone
      ? <p role="alert" className="text-sm text-destructive">Kejadian ini sudah dihapus dari versi terbaru.</p>
      : <EventEditor key={selection} item={item} closed={() => setSelection(undefined)} locked={locked} save={save} />)}
    {snapshot.events.length === 0
      ? <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada kejadian pada versi ini.</p>
      : <ol className="divide-y rounded-xl border bg-card">
        {snapshot.events.map(event => <li key={event.id} className="grid gap-2 p-4 sm:grid-cols-[11rem_1fr]">
          <div className="text-sm">
            {event.date && <time className="block font-medium" dateTime={event.date}>{displayDay(event.date)}</time>}
            <span className={event.precision === 'estimated' ? 'font-medium text-amber-800' : 'text-muted-foreground'}>{precisionLabels[event.precision]}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="break-words font-semibold">{event.title}</h3>
            {event.description && <p className="whitespace-pre-line break-words text-sm">{event.description}</p>}
            <SourceList {...event} />
            {editable && <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => setSelection(event.id)}>Ubah kejadian</Button>
              <Button size="sm" variant="ghost" disabled={locked} onClick={() => {
                if (window.confirm('Hapus kejadian ini dari kronologi terbaru?')) void save('/events/' + event.id, 'DELETE', {});
              }}>Hapus kejadian</Button>
            </div>}
          </div>
        </li>)}
      </ol>}
  </section>;
}
