import type { CSSProperties } from 'react';
import type { LandingTheme } from '../types';

/** Degradado nativo del título del Hero, configurable desde el admin. */
export function heroTitleGradientStyle(theme: LandingTheme, titleColor: string): CSSProperties {
  if (theme.hero_title_gradient_enabled !== '1') return {};

  const from = theme.hero_title_gradient_from || titleColor;
  const to = theme.hero_title_gradient_to || from;
  const mid = theme.hero_title_gradient_mid;
  const angle = Number(theme.hero_title_gradient_angle) || 90;
  const stops = mid
    ? `${from} 0%, ${mid} 50%, ${to} 100%`
    : `${from} 0%, ${to} 100%`;

  return {
    backgroundImage: `linear-gradient(${angle}deg, ${stops})`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    color: 'transparent',
  };
}
