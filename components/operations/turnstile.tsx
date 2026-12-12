'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

type TurnstileApi = {
  render(element: HTMLElement, settings: Record<string, unknown>): string;
  remove(widget: string): void;
};

export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function Turnstile({ action, onToken }: { action: string; onToken: (value: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
    if (!ready || !api || !host.current || !turnstileSiteKey) return;
    const widget = api.render(host.current, {
      sitekey: turnstileSiteKey, action, language: 'id', size: 'flexible', callback: onToken,
      'expired-callback': () => onToken(''), 'error-callback': () => onToken(''),
    });
    return () => api.remove(widget);
  }, [action, onToken, ready]);

  if (!turnstileSiteKey) return null;
  return <>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} />
    <div ref={host} />
  </>;
}
