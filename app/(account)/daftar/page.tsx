import { AccountForm } from '../account-form';
import { redirectSignedIn } from '@/lib/account-session';

export default async function Page() {
  await redirectSignedIn();
  return <AccountForm mode="register" />;
}
