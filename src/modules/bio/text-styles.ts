import type { CSSProperties } from 'react';
import type { BioTextStyleSlot, BioTextStyles } from './types';

export const BIO_FONT_OPTIONS = [
  { value: '', label: 'Predeterminada' },
  { value: 'Inter, system-ui, sans-serif', label: 'Inter' },
  { value: 'Newsreader, Georgia, serif', label: 'Newsreader (serif)' },
  { value: 'Geist, system-ui, sans-serif', label: 'Geist' },
  { value: "'JetBrains Mono', monospace", label: 'JetBrains Mono' },
] as const;

export function getBioTextStyle(
  styles: BioTextStyles | null | undefined,
  slot: BioTextStyleSlot
): CSSProperties {
  const style = styles?.[slot];
  if (!style) return {};

  return {
    ...(style.fontFamily ? { fontFamily: style.fontFamily } : {}),
    ...(style.fontSize ? { fontSize: `${style.fontSize}px` } : {}),
    ...(style.fontWeight ? { fontWeight: style.fontWeight } : {}),
    ...(style.italic ? { fontStyle: 'italic' } : {}),
  };
}
