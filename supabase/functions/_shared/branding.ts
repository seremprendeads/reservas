import { normalizarShopConfig } from "./shop-config.ts";
import { isAllowedBrandingFont } from "./fonts.ts";

type JsonObject = Record<string, unknown>;

const MAX_PAYLOAD_BYTES = 128 * 1024;
const MAX_URL = 2048;
const MAX_TITLE = 120;
const MAX_SUBTITLE = 200;

const DEFAULTS = {
  title: "Reserva tu Turno",
  subtitle: "Implementación digital para servicios",
  primary_color: "#059669",
  background_color: "#111827",
  card_bg_color: "#1f2937",
  text_color: "#ffffff",
  muted_color: "#e6e6e6",
  caption_color: "#e6e6e6",
  header_title_color: "#ffffff",
  header_description_color: "#e6e6e6",
  main_title_color: "#ffffff",
  main_description_color: "#e6e6e6",
} as const;

class BrandingError extends Error {}

function fail(message: string): never {
  throw new BrandingError(message);
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) continue;
    out += char;
    if (out.length >= max) break;
  }
  return out.trim();
}

function textValue(value: unknown, max: number, fallback: string): string {
  const clean = cleanText(value, max);
  return clean || fallback;
}

function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127 || value[i] === "\\") return true;
  }
  return false;
}

export function safeImageUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const v = value.trim();
  if (!v || v.length > MAX_URL) return "";
  if (hasUnsafeUrlChars(v)) return "";
  if (/^(?:javascript|data|vbscript|file|blob|about):/i.test(v)) return "";
  if (v.startsWith("/")) return v.startsWith("//") ? "" : v;
  try {
    const url = new URL(v);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (!v || v.length > 80) return fallback;
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  if (/^(?:rgb|rgba|hsl|hsla)\(\s*[-+0-9.%\s,/]+\s*\)$/i.test(v)) return v;
  if (/^[a-z]{3,20}$/i.test(v)) return v;
  return fallback;
}

function safeOpacity(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function safeFont(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") fail("Tipografía no permitida.");
  const v = value.trim();
  if (!v) return undefined;
  if (!isAllowedBrandingFont(v)) fail("Tipografía no permitida.");
  return v;
}

export type BrandingValue = {
  logo_url: string;
  logo_shape: "circle" | "square";
  title: string;
  subtitle: string;
  primary_color: string;
  background_color: string;
  card_bg_color: string;
  text_color: string;
  muted_color: string;
  caption_color: string;
  background_image_url: string;
  bg_opacity: number;
  overlay_color: string;
  header_color: string;
  header_opacity: number;
  header_title_color: string;
  header_description_color: string;
  main_title_color: string;
  main_description_color: string;
  font_heading?: string;
  font_body?: string;
  shop_config: Record<string, unknown> | null;
};

export type BrandingResult =
  | { ok: true; value: BrandingValue }
  | { ok: false; error: string };

export function normalizarBranding(raw: unknown): BrandingResult {
  try {
    if (!isObject(raw)) fail("Datos de apariencia inválidos.");

    let bytes = 0;
    try {
      bytes = new TextEncoder().encode(JSON.stringify(raw)).length;
    } catch {
      fail("Datos de apariencia inválidos.");
    }
    if (bytes > MAX_PAYLOAD_BYTES) {
      fail("Los datos de apariencia superan el tamaño máximo permitido.");
    }

    const shop = normalizarShopConfig(raw.shop_config);
    if (!shop.ok) return { ok: false, error: shop.error };

    const background = safeColor(raw.background_color, DEFAULTS.background_color);
    const cardBg = safeColor(raw.card_bg_color, DEFAULTS.card_bg_color);
    const text = safeColor(raw.text_color, DEFAULTS.text_color);
    const muted = safeColor(raw.muted_color, DEFAULTS.muted_color);
    const caption = safeColor(raw.caption_color, DEFAULTS.caption_color);
    const fontHeading = safeFont(raw.font_heading);
    const fontBody = safeFont(raw.font_body);

    return {
      ok: true,
      value: {
        logo_url: safeImageUrl(raw.logo_url),
        logo_shape: raw.logo_shape === "square" ? "square" : "circle",
        title: textValue(raw.title, MAX_TITLE, DEFAULTS.title),
        subtitle: textValue(raw.subtitle, MAX_SUBTITLE, DEFAULTS.subtitle),
        primary_color: safeColor(raw.primary_color, DEFAULTS.primary_color),
        background_color: background,
        card_bg_color: cardBg,
        text_color: text,
        muted_color: muted,
        caption_color: caption,
        background_image_url: safeImageUrl(raw.background_image_url),
        bg_opacity: safeOpacity(raw.bg_opacity, 80),
        overlay_color: safeColor(raw.overlay_color, background),
        header_color: safeColor(raw.header_color, cardBg),
        header_opacity: safeOpacity(raw.header_opacity, 26),
        header_title_color: safeColor(raw.header_title_color, text),
        header_description_color: safeColor(raw.header_description_color, muted),
        main_title_color: safeColor(raw.main_title_color, text),
        main_description_color: safeColor(raw.main_description_color, caption),
        ...(fontHeading !== undefined ? { font_heading: fontHeading } : {}),
        ...(fontBody !== undefined ? { font_body: fontBody } : {}),
        shop_config: shop.value,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof BrandingError ? error.message : "Datos de apariencia inválidos.",
    };
  }
}
