import type { Persona } from '@/lib/types';
import { cn } from '@/lib/utils';

export const avatarPalette: Record<string, [string, string]> = {
  teal: ['#2DD4BF', '#0F3A3C'], amber: ['#FBBF24', '#3A2C0C'], sky: ['#7DD3FC', '#0C2A3A'], violet: ['#C4B5FD', '#25193F'],
  rose: ['#FDA4AF', '#3B1520'], lime: ['#BEF264', '#22300C'], slate: ['#CBD5E1', '#1E2A36'], orange: ['#FDBA74', '#3A1F0C'],
};

function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

/** Deterministic 5x5 symmetric pattern from the persona seed: recognisable, never a photo. */
export function Avatar({ persona, size = 36, className }: { persona: Pick<Persona, 'alias' | 'avatarSeed' | 'avatarColor'>; size?: number; className?: string }) {
  const [fg, bg] = avatarPalette[persona.avatarColor] ?? avatarPalette.teal;
  const bits = hash(persona.avatarSeed + persona.alias);
  const cells: [number, number][] = [];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
    if ((bits >> (row * 3 + col)) & 1) { cells.push([col, row]); if (col < 2) cells.push([4 - col, row]); }
  }
  return (
    <svg viewBox="0 0 7 7" width={size} height={size} className={cn('shrink-0 rounded-lg', className)} role="img" aria-label={'Avatar ' + persona.alias}>
      <rect width="7" height="7" fill={bg} />
      {cells.map(([x, y]) => <rect key={x + '-' + y} x={x + 1} y={y + 1} width="1.02" height="1.02" fill={fg} />)}
    </svg>
  );
}

export function PersonaName({ persona, className }: { persona: Persona; className?: string }) {
  return <a href={'/profil/' + persona.publicId} className={cn('font-medium hover:text-primary hover:underline', className)}>@{persona.alias}</a>;
}
