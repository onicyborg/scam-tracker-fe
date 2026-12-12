'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { OperationState, useOperation } from './shared';

export function PublicEvidence({ id }: { id: string }) {
  const path = '/publications/' + id + '/evidence';
  const { data, error } = useOperation<{ id: string }[]>(path);
  return <div className="grid max-w-xl gap-4">
    <h1 className="text-3xl font-semibold tracking-tight">Bukti yang dipublikasikan</h1>
    <OperationState loading={!data && !error} error={error} />
    {data?.length === 0 && <p className="text-sm text-muted-foreground">Publikasi ini menampilkan ringkasan hasil tinjauan.</p>}
    {data?.map((item, index) => <Button key={item.id} asChild variant="outline" className="w-fit">
      <a href={'/api/v1' + path + '/' + item.id} target="_blank" rel="noreferrer">Lihat salinan bukti {index + 1}</a>
    </Button>)}
    <Link className="text-sm font-medium text-primary underline" href={'/sanggah?publikasi=' + id}>Ajukan sanggahan</Link>
  </div>;
}
