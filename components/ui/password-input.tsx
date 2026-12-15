'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Password field with a show/hide toggle. The toggle is a real button, so it works with keyboard and screen readers. */
export function PasswordInput({ id, style, ...props }: Omit<ComponentProps<'input'>, 'type'> & { id: string }) {
  const [visible, setVisible] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const Icon = visible ? EyeOff : Eye;
  // Never leave a revealed password on screen: hide it again when the form is submitted.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const hide = () => setVisible(false);
    form.addEventListener('submit', hide);
    return () => form.removeEventListener('submit', hide);
  }, []);
  return (
    <div className="relative" onBlur={event => {
      // ...and when focus leaves both the field and its toggle button.
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisible(false);
    }}>
      <input ref={input} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props}
        id={id} type={visible ? 'text' : 'password'} style={{ ...style, paddingRight: '2.75rem' }} />
      <button type="button" onClick={() => setVisible(value => !value)}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={visible} aria-controls={id}
        title={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary">
        <Icon className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}
