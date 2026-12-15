'use client';

import { sileo } from 'sileo';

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
      if (response.ok) { sileo.success({ title: 'Alamat email diperbarui' }); history.replaceState(null, '', '/verifikasi-email'); }
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="space-y-3">
      {status === 'success' ? <p role="status" className="account-notice">Email baru sudah terverifikasi.</p> :
        <Button className="account-submit min-h-11" onClick={() => void confirm()} disabled={status === 'pending'}>
          {status === 'pending' ? 'Mengonfirmasi…' : 'Konfirmasi email baru'}
        </Button>}
      {status === 'error' && <p role="alert" className="account-notice">Tautan belum bisa digunakan.</p>}
    </div>
  );
}
