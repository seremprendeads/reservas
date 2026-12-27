import type { CSSProperties } from 'react';
import type { LandingTheme } from '../types';

interface GradientParts {
  enabled?: boolean;
  from?: string | null;
  mid?: string | null;
  to?: string | null;
  angle?: number | string;
  fallback: string | null | undefined;
}

/** Arma un linear-gradient CSS a partir de colores y ángulo configurables. */
export function cssGradient({ enabled, from, mid, to, angle, fallback }: GradientParts): string | undefined {
  if (!enabled) return undefined;
  const fromColor = from || fallback;
  const toColor = to || fromColor;
  let deg = 90;
  if (angle !== undefined && angle !== '') {
    const n = typeof angle === 'number' ? angle : Number(angle);
    if (Number.isFinite(n)) deg = Math.min(360, Math.max(0, n));
  }
  const stops = mid
    ? `${fromColor} 0%, ${mid} 50%, ${toColor} 100%`
    : `${fromColor} 0%, ${toColor} 100%`;
  return `linear-gradient(${deg}deg, ${stops})`;
}

/** Degradado de fondo de una sección guardado en el theme (`<base>_gradient_*`). */
export function backgroundGradient(theme: LandingTheme, base: string, color?: string | null): string | undefined {
  return cssGradient({
    enabled: theme[`${base}_gradient_enabled`] === '1',
    from: theme[`${base}_gradient_from`],
    mid: theme[`${base}_gradient_mid`],
    to: theme[`${base}_gradient_to`],
    angle: theme[`${base}_gradient_angle`],
    fallback: color,
  });
}

/**
 * Estilo de fondo de una sección: degradado si está activado y no hay imagen;
 * si hay imagen, queda transparente para dejar ver la imagen de fondo.
 */
export function sectionBgStyle(
  theme: LandingTheme,
  base: string,
  color: string,
  hasImage = false,
): CSSProperties {
  if (hasImage) return { backgroundColor: 'transparent' };
  const gradient = backgroundGradient(theme, base, color);
  return gradient
    ? { backgroundColor: color, backgroundImage: gradient }
    : { backgroundColor: color };
}
