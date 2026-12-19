import type { CSSProperties } from 'react';
import type { BioTextStyleSlot, BioTextStyles } from './types';

export const BIO_FONT_OPTIONS = [
  { value: '', label: 'Predeterminada' },
  { value: 'Inter, system-ui, sans-serif', label: 'Inter' },
  { value: 'Newsreader, Georgia, serif', label: 'Newsreader (serif)' },
  { value: 'Geist, system-ui, sans-serif', label: 'Geist' },
  { value: "'JetBrains Mono', monospace", label: 'JetBrains Mono' },
  { value: 'Fraunces, Georgia, serif', label: 'Fraunces (serif)' },
  { value: "'Playfair Display', Georgia, serif", label: 'Playfair Display (serif)' },
  { value: "'Cormorant Garamond', Georgia, serif", label: 'Cormorant Garamond (serif)' },
  { value: "'Libre Baskerville', Georgia, serif", label: 'Libre Baskerville (serif)' },
  { value: "'DM Serif Display', Georgia, serif", label: 'DM Serif Display (serif)' },
  { value: 'Manrope, system-ui, sans-serif', label: 'Manrope' },
  { value: "'Plus Jakarta Sans', system-ui, sans-serif", label: 'Plus Jakarta Sans' },
  { value: "'Instrument Sans', system-ui, sans-serif", label: 'Instrument Sans' },
  { value: 'Poppins, system-ui, sans-serif', label: 'Poppins' },
  { value: 'Outfit, system-ui, sans-serif', label: 'Outfit' },
  { value: "'Dancing Script', cursive", label: 'Dancing Script (cursiva)' },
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
