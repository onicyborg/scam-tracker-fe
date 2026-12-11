import { AccountForm } from '../account-form';

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <AccountForm mode="reset" token={typeof token === 'string' ? token : undefined} />;
}
