import type { LandingTheme } from '../types';

function parseRgb(color: string): [number, number, number] | null {
  const value = color.trim();
  const hex = value.replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(hex) || /^[0-9a-f]{8}$/i.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const match = value.match(/^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i);
  if (match) return [Number(match[1]), Number(match[2]), Number(match[3])];
  return null;
}

export function isLightColor(color?: string | null): boolean {
  if (!color) return true;
  const rgb = parseRgb(color);
  if (!rgb) return true;
  const [r, g, b] = rgb;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

export function autoHeaderTextColor(theme: LandingTheme, background: string): string {
  const bgIsLight = isLightColor(background);
  const themeText = theme.text_color || '#111111';
  const themeTextIsLight = isLightColor(themeText);
  if (bgIsLight) return themeTextIsLight ? '#111827' : themeText;
  return themeTextIsLight ? '#ffffff' : themeText;
}

export function headerTopTextColor(theme: LandingTheme, headerStyle: string): string {
  if (theme.header_bg_color) return autoHeaderTextColor(theme, theme.header_bg_color);
  if (headerStyle === 'gradient' || headerStyle === 'transparent') return '#ffffff';
  return theme.text_color;
}

export function headerScrolledBackground(theme: LandingTheme, headerStyle: string): string {
  if (theme.header_bg_scrolled_color) return theme.header_bg_scrolled_color;
  return headerStyle === 'gradient' ? theme.primary_color : 'rgba(255,255,255,0.92)';
}
