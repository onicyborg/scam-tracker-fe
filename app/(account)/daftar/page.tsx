import { AccountForm } from '../account-form';
import { redirectSignedIn } from '@/lib/redirect-signed-in';

export default async function Page() {
  await redirectSignedIn();
  return <AccountForm mode="register" />;
}
