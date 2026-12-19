import { getGoogleFontsUrl } from '../modules/landing/config';

const SERIF_FONTS = new Set([
  'Newsreader',
  'Fraunces',
  'Playfair Display',
  'Cormorant Garamond',
  'Libre Baskerville',
  'DM Serif Display',
]);

function cleanFontName(value: string): string {
  const first = value.split(',')[0] || '';
  return first.replace(/^['"]+|['"]+$/g, '').trim();
}

export function brandingFontStack(name: string | null | undefined, kind: 'heading' | 'body'): string {
  const clean = cleanFontName(name || '');
  if (!clean) {
    return kind === 'heading'
      ? "'Newsreader', Georgia, serif"
      : "'Inter', system-ui, sans-serif";
  }
  if (clean === 'Dancing Script') return "'Dancing Script', cursive";
  if (SERIF_FONTS.has(clean)) return `'${clean}', Georgia, serif`;
  return `'${clean}', system-ui, sans-serif`;
}

/**
 * Inyecta una sola vez el CSS de Google Fonts para las familias pedidas.
 * Acepta nombres ("Playfair Display") o stacks ("'Inter', system-ui, ...").
 */
export function ensureGoogleFonts(fonts: Array<string | null | undefined>): void {
  const names = fonts
    .filter((font): font is string => typeof font === 'string' && font.trim().length > 0)
    .map(cleanFontName);
  const url = getGoogleFontsUrl(...names);
  if (!url || typeof document === 'undefined') return;

  const alreadyLoaded = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]'))
    .some(link => link.getAttribute('href') === url);
  if (alreadyLoaded) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}
