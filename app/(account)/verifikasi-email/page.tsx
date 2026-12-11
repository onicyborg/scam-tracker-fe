import Link from 'next/link';
import { ChangeConfirmation } from './change-confirmation';

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ status?: string; error?: string; change?: string }> }) {
  const { status, error, change } = await searchParams;
  return (
    <>
      <h1 className="mb-5 text-3xl font-semibold tracking-tight">Verifikasi email</h1>
      {typeof change === 'string' && <ChangeConfirmation token={change} />}
      {!change && <p className="mb-6 text-muted-foreground">
        {error ? 'Tautan verifikasi tidak dapat digunakan. Coba masuk untuk meminta tautan baru.' :
          status === 'sent' ? 'Buka tautan verifikasi yang dikirim ke alamat email kamu.' :
          'Jika verifikasi sudah selesai, kamu bisa masuk ke akun.'}
      </p>}
      <Link className="text-primary underline" href="/masuk">Masuk</Link>
    </>
  );
}
