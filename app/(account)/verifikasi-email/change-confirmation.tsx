'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function ChangeConfirmation({ token }: { token: string }) {
  const [status, setStatus] = useState<'ready' | 'pending' | 'success' | 'error'>('ready');
  async function confirm() {
    setStatus('pending');
    try {
      const response = await fetch('/api/v1/me/email/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
      });
      setStatus(response.ok ? 'success' : 'error');
      if (response.ok) history.replaceState(null, '', '/verifikasi-email');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="mb-6">
      {status === 'success' ? <p role="status">Email baru sudah terverifikasi.</p> :
        <Button onClick={() => void confirm()} disabled={status === 'pending'}>Konfirmasi email baru</Button>}
      {status === 'error' && <p role="alert" className="mt-3 text-destructive">Tautan belum bisa digunakan.</p>}
    </div>
  );
}
