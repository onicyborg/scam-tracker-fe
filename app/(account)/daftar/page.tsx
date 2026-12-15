import { AccountForm } from '../account-form';
import { redirectSignedIn } from '@/lib/session';

export default async function Page() {
  await redirectSignedIn();
  return <AccountForm mode="register" />;
}
