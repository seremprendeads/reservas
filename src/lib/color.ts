export type RgbaColor = { r: number; g: number; b: number; a: number };

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = HEX_RE.exec(value.trim());
  if (!match) return null;
  let hex = match[1].toLowerCase();
  if (hex.length === 3 || hex.length === 4) {
    hex = hex.split('').map(char => char + char).join('');
  }
  return `#${hex}`;
}

export function hexToRgba(value: string | null | undefined): RgbaColor | null {
  const hex = normalizeHexColor(value);
  if (!hex) return null;
  const raw = hex.slice(1);
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
    a: raw.length === 8 ? parseInt(raw.slice(6, 8), 16) / 255 : 1,
  };
}

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
}

export function rgbaToHex(color: RgbaColor): string {
  const base = `#${toHexByte(color.r)}${toHexByte(color.g)}${toHexByte(color.b)}`;
  const alpha = toHexByte(color.a * 255);
  return alpha === 'ff' ? base : `${base}${alpha}`;
}

export function withAlphaHex(color: string, alphaHex: string): string {
  const rgba = hexToRgba(color);
  const alpha = parseInt(alphaHex, 16) / 255;
  if (!rgba || !Number.isFinite(alpha)) return color;
  return rgbaToHex({ ...rgba, a: rgba.a * Math.max(0, Math.min(1, alpha)) });
}

export function withAlphaPercent(color: string, opacity: number): string {
  const rgba = hexToRgba(color);
  if (!rgba) return color;
  const percent = Math.max(0, Math.min(100, opacity));
  return rgbaToHex({ ...rgba, a: rgba.a * (percent / 100) });
}

export function opaqueHex(color: string, fallback = '#000000'): string {
  const rgba = hexToRgba(color);
  if (!rgba) return normalizeHexColor(fallback)?.slice(0, 7) ?? '#000000';
  return rgbaToHex({ ...rgba, a: 1 });
}

export function keepAlphaFrom(nextColor: string, previousColor: string): string {
  const next = hexToRgba(nextColor);
  const previous = hexToRgba(previousColor);
  if (!next) return normalizeHexColor(nextColor) ?? nextColor;
  if (!previous || previous.a >= 1) return rgbaToHex(next);
  return rgbaToHex({ ...next, a: previous.a });
}
