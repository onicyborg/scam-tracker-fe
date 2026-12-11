import type { ComponentProps } from 'react';

export function AccountInput({ label, id, ...props }: ComponentProps<'input'> & { label: string; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      <input id={id} {...props}
        className="min-h-11 w-full rounded-md border border-input bg-card px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}
