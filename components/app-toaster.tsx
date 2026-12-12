'use client';

import { Toaster } from 'sileo';

export function AppToaster() {
  return <Toaster position="bottom-right" theme="dark" options={{ fill: 'var(--card)', autopilot: false }} />;
}
