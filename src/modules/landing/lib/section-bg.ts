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

export interface GradientSpec {
  from: string;
  mid?: string;
  to: string;
  angle: number;
}

/** Partes del degradado de una sección si está activo (`<base>_gradient_*`). */
export function backgroundGradientSpec(theme: LandingTheme, base: string, color?: string | null): GradientSpec | undefined {
  if (theme[`${base}_gradient_enabled`] !== '1') return undefined;
  const from = theme[`${base}_gradient_from`] || color || '';
  if (!from) return undefined;
  const to = theme[`${base}_gradient_to`] || from;
  const mid = theme[`${base}_gradient_mid`] || undefined;
  let angle = 90;
  const rawAngle = theme[`${base}_gradient_angle`];
  if (rawAngle !== undefined && rawAngle !== '') {
    const n = Number(rawAngle);
    if (Number.isFinite(n)) angle = Math.min(360, Math.max(0, n));
  }
  return { from, mid, to, angle };
}

export function gradientSpecToCss(spec: GradientSpec): string {
  const stops = spec.mid
    ? `${spec.from} 0%, ${spec.mid} 50%, ${spec.to} 100%`
    : `${spec.from} 0%, ${spec.to} 100%`;
  return `linear-gradient(${spec.angle}deg, ${stops})`;
}

/** Degradado de fondo de una sección guardado en el theme (`<base>_gradient_*`). */
export function backgroundGradient(theme: LandingTheme, base: string, color?: string | null): string | undefined {
  const spec = backgroundGradientSpec(theme, base, color);
  return spec ? gradientSpecToCss(spec) : undefined;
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

/**
 * Cuando una sección tiene clase CSS propia y degradado activo, el degradado
 * se pinta en el contenedor y el patrón de la clase queda por encima.
 */
export function classGradientLayerStyle(
  theme: LandingTheme,
  base: string,
  color: string | null | undefined,
  hasImage: boolean,
  customClass?: string,
): CSSProperties | undefined {
  if (!customClass || hasImage) return undefined;
  const gradient = backgroundGradient(theme, base, color);
  if (!gradient) return undefined;
  return { backgroundColor: color || undefined, backgroundImage: gradient };
}

/** En la sección con clase propia: deja ver el degradado del contenedor debajo del patrón. */
export function classPatternLayerStyle(
  theme: LandingTheme,
  base: string,
  color: string | null | undefined,
  hasImage: boolean,
  customClass?: string,
): CSSProperties | undefined {
  if (!customClass || hasImage) return undefined;
  return backgroundGradient(theme, base, color) ? { backgroundColor: 'transparent' } : undefined;
}
