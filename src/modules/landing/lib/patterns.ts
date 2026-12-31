import type { CSSProperties } from 'react';
import { hexToRgba, normalizeHexColor } from '../../../lib/color';

export const PATTERN_GRID_CLASS = 'bg-cuadricula';
export const PATTERN_DOTS_CLASS = 'bg-puntos';
export const DEFAULT_PATTERN_GRID_COLOR = '#D6A354';
export const DEFAULT_PATTERN_DOTS_COLOR = '#D6A354';
export const DEFAULT_PATTERN_GRID_BG_COLOR = '#111111';
export const DEFAULT_PATTERN_DOTS_BG_COLOR = '#1a1a1a';

export const PATTERN_PRESET_CSS = `[data-landing-root] .bg-cuadricula {
  background-color: var(--patron-cuadricula-bg, #111111);
  background-image:
    radial-gradient(ellipse 70% 50% at 50% 0%, rgba(168,50,50,.22), transparent 60%),
    radial-gradient(ellipse 60% 40% at 100% 30%, rgba(214,163,84,.12), transparent 60%),
    linear-gradient(rgba(var(--patron-cuadricula-rgb, 214, 163, 84), .07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--patron-cuadricula-rgb, 214, 163, 84), .07) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 44px 44px, 44px 44px;
}

[data-landing-root] .bg-puntos {
  background-color: var(--patron-puntos-bg, #1a1a1a);
  background-image:
    radial-gradient(ellipse 60% 50% at 0% 0%, rgba(168,50,50,.20), transparent 60%),
    radial-gradient(ellipse 50% 45% at 100% 100%, rgba(214,163,84,.10), transparent 60%),
    radial-gradient(circle, rgba(var(--patron-puntos-rgb, 214, 163, 84), .18) 1px, transparent 1.5px);
  background-size: 100% 100%, 100% 100%, 22px 22px;
}

[data-landing-root] .bg-cuadricula.bg-puntos {
  background-color: var(--patron-cuadricula-bg, #111111);
  background-image:
    radial-gradient(ellipse 70% 50% at 50% 0%, rgba(168,50,50,.22), transparent 60%),
    radial-gradient(ellipse 60% 40% at 100% 30%, rgba(214,163,84,.12), transparent 60%),
    radial-gradient(ellipse 60% 50% at 0% 0%, rgba(168,50,50,.20), transparent 60%),
    radial-gradient(ellipse 50% 45% at 100% 100%, rgba(214,163,84,.10), transparent 60%),
    radial-gradient(circle, rgba(var(--patron-puntos-rgb, 214, 163, 84), .18) 1px, transparent 1.5px),
    linear-gradient(rgba(var(--patron-cuadricula-rgb, 214, 163, 84), .07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--patron-cuadricula-rgb, 214, 163, 84), .07) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 100% 100%, 100% 100%, 22px 22px, 44px 44px, 44px 44px;
}`;

function rgbChannels(color: string | null | undefined, fallback: string): string {
  const rgba = hexToRgba(color);
  return rgba ? `${rgba.r}, ${rgba.g}, ${rgba.b}` : fallback;
}

export function patternCssVars(
  gridColor?: string | null,
  dotsColor?: string | null,
  gridBgColor?: string | null,
  dotsBgColor?: string | null,
): CSSProperties {
  const vars: Record<string, string> = {
    '--patron-cuadricula-rgb': rgbChannels(gridColor, '214, 163, 84'),
    '--patron-puntos-rgb': rgbChannels(dotsColor, '214, 163, 84'),
    '--patron-cuadricula-bg': normalizeHexColor(gridBgColor) ?? DEFAULT_PATTERN_GRID_BG_COLOR,
    '--patron-puntos-bg': normalizeHexColor(dotsBgColor) ?? DEFAULT_PATTERN_DOTS_BG_COLOR,
  };
  return vars as CSSProperties;
}
