import type { ComponentProps } from 'react';

export function AccountInput({ label, id, hint, ...props }: ComponentProps<'input'> & {
  label: string;
  id: string;
  hint?: string;
}) {
  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={hint ? id + '-hint' : undefined} {...props} />
      {hint && <p id={id + '-hint'}>{hint}</p>}
    </div>
  );
}
