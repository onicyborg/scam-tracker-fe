import type { ComponentProps } from 'react';
import { PasswordInput } from '@/components/ui/password-input';

export function AccountInput({ label, id, hint, error, ...props }: ComponentProps<'input'> & {
  label: string;
  id: string;
  hint?: string;
  error?: string;
}) {
  const describedBy = [hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ') || undefined;
  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      {props.type === 'password'
        ? <PasswordInput {...{ ...props, type: undefined }} id={id} aria-describedby={describedBy} aria-invalid={error ? true : undefined} />
        : <input id={id} aria-describedby={describedBy} aria-invalid={error ? true : undefined} {...props} />}
      {hint && <p id={id + '-hint'}>{hint}</p>}
      {error && <p id={id + '-error'} className="account-field-error">{error}</p>}
    </div>
  );
}
