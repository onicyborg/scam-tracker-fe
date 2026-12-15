import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChangeConfirmation } from './change-confirmation';
import { AccountHeading } from '@/components/account/account-heading';

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ status?: string; error?: string; change?: string }> }) {
  const { status, error, change } = await searchParams;
  return (
    <>
      <AccountHeading title="Verifikasi email" icon={MailCheck} />
      {typeof change === 'string' && <ChangeConfirmation token={change} />}
      {!change && <p className="account-notice">
        {error ? 'Tautan verifikasi tidak dapat digunakan. Coba masuk untuk meminta tautan baru.' :
          status === 'sent' ? 'Buka tautan verifikasi yang dikirim ke alamat email kamu.' :
          'Jika verifikasi sudah selesai, kamu bisa masuk ke akun.'}
      </p>}
      <Button asChild className="account-submit mt-5 min-h-11"><Link href="/masuk">Masuk</Link></Button>
    </>
  );
}
