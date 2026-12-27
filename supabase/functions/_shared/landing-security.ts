/**
 * Validación server-side para el contenido de la landing.
 *
 * El frontend ya valida las plantillas JSON, pero el backend no debe confiar
 * en el cliente: cualquiera podría llamar a admin-manage-landing con un cuerpo
 * manipulado. Esta capa:
 *   - limita tamaño, profundidad, cantidad de claves y de items;
 *   - descarta claves peligrosas de prototipo;
 *   - bloquea protocolos de URL ejecutables o exóticos;
 *   - valida colores y tamaños CSS básicos;
 *   - deja intactos los campos que el panel ya permitía editar.
 */

const MAX_PAYLOAD_BYTES = 512 * 1024;
const MAX_DEPTH = 24;
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_KEYS = 300;
const MAX_TEXT_LENGTH = 10_000;
const MAX_CUSTOM_CSS_LENGTH = 20_000;
const MAX_CUSTOM_CLASS_LENGTH = 200;
const MAX_STYLESHEET_URL_LENGTH = 2_048;

const UNSAFE_CSS_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /@import\b/i, label: "@import" },
  { pattern: /@charset\b/i, label: "@charset" },
  { pattern: /@namespace\b/i, label: "@namespace" },
  { pattern: /expression\s*\(/i, label: "expression()" },
  { pattern: /javascript\s*:/i, label: "javascript:" },
  { pattern: /vbscript\s*:/i, label: "vbscript:" },
  { pattern: /data\s*:/i, label: "data:" },
  { pattern: /url\s*\(/i, label: "url()" },
  { pattern: /(?:-moz-binding|behavior)\s*:/i, label: "behavior" },
  { pattern: /(?:image-set|cross-fade|element|src)\s*\(/i, label: "funciones externas" },
  { pattern: /\\/, label: "secuencias de escape" },
  { pattern: /</, label: "etiquetas HTML" },
];

const CLASS_TOKEN_RE = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;

const FONT_IDS = new Set([
  "Fraunces",
  "Playfair Display",
  "Cormorant Garamond",
  "Libre Baskerville",
  "DM Serif Display",
  "Geist",
  "Inter",
  "Manrope",
  "Plus Jakarta Sans",
  "Instrument Sans",
  "Poppins",
  "Outfit",
  "Dancing Script",
]);

const BUTTON_RADII = new Set([
  "",
  "rounded",
  "rounded-none",
  "rounded-sm",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "rounded-2xl",
  "rounded-3xl",
  "rounded-full",
]);

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const SECTION_KEYS = new Set([
  "header",
  "hero",
  "about",
  "about_text",
  "main_service",
  "secondary_services",
  "why_choose_us",
  "gallery",
  "banner",
  "shop_invite",
  "testimonials",
  "faq",
  "cta",
  "plans",
  "map",
  "popup",
  "maintenance",
  "seo_marketing",
  "footer",
  "dividers",
  "advanced",
]);

const LINK_FIELDS = new Set([
  "href",
  "button_url",
  "google_review_url",
  "primary_button_url",
  "secondary_button_url",
  "canonical_url",
  "business_url",
  "fb_page_url",
]);

const IMAGE_FIELDS = new Set([
  "url",
  "image_url",
  "logo_image_url",
  "logo_url",
  "presentation_image_url",
  "cover_image",
  "background_image",
  "og_image",
  "twitter_image",
  "business_logo",
  "image",
]);

type Obj = Record<string, unknown>;

export interface SanitizedLandingContent {
  sections: unknown;
  theme: unknown;
  template: string;
  visible_sections: string[];
  logo_url: string | null;
}

export type LandingContentValidation =
  | { ok: true; value: SanitizedLandingContent }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) continue;
    out += char;
    if (out.length >= MAX_TEXT_LENGTH) break;
  }
  return out;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function safeColor(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (v.length > 80) return "";
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  if (/^(?:rgb|rgba|hsl|hsla)\(\s*[-+0-9.%\s,/]+\s*\)$/i.test(v)) return v;
  if (/^[a-z]{3,20}$/i.test(v)) return v;
  return "";
}

function safeCssLength(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (v === "auto" || v === "normal") return v;
  if (/^-?(?:\d+|\d*\.\d+)(?:px|rem|em|%|vw|vh|vmin|vmax|pt|ch|ex)?$/i.test(v)) return v;
  return "";
}

function safeUrl(value: string, kind: "link" | "image" | "map"): string {
  const v = value.trim();
  if (!v) return "";
  if (v.length > 2048) return "";
  if (hasControlChars(v)) return "";
  if (/^(?:javascript|data|vbscript|file|blob|about):/i.test(v)) return "";

  if (kind === "link") {
    if (/^#(?:[A-Za-z0-9_-]+)?$/.test(v)) return v;
    if (/^\/[^/\s]/.test(v)) return v;
    if (/^(?:mailto|tel):[^\s]+$/i.test(v)) return v;
  }

  if (kind === "image" && /^\/[^/\s]/.test(v)) return v;

  try {
    const url = new URL(v);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function safeMapUrl(value: string): string {
  const match = value.match(/src\s*=\s*["']([^"']+)["']/i);
  return safeUrl(match ? match[1] : value, "map");
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, "");
}

function stripControlChars(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code === 9 || code === 10 || (code >= 32 && code !== 127)) out += char;
  }
  return out;
}

function hasWhitespaceOrControl(value: string): boolean {
  if (/\s/.test(value)) return true;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function sanitizeCustomCss(raw: string): string {
  if (!raw.trim() || raw.length > MAX_CUSTOM_CSS_LENGTH) return "";
  const css = stripCssComments(stripControlChars(raw.replace(/\r\n?/g, "\n")));
  for (const { pattern } of UNSAFE_CSS_PATTERNS) {
    if (pattern.test(css)) return "";
  }
  return css.trim();
}

function sanitizeCssClassList(raw: string): string {
  if (!raw || raw.length > MAX_CUSTOM_CLASS_LENGTH) return "";
  const tokens = raw.trim().split(/\s+/).filter(Boolean);
  const safe: string[] = [];
  for (const token of tokens) {
    if (CLASS_TOKEN_RE.test(token) && !safe.includes(token)) safe.push(token);
  }
  const joined = safe.join(" ");
  return joined.length <= MAX_CUSTOM_CLASS_LENGTH ? joined : "";
}

function sanitizeStylesheetUrl(raw: string): string {
  const value = raw.trim();
  if (!value || value.length > MAX_STYLESHEET_URL_LENGTH) return "";
  if (hasWhitespaceOrControl(value)) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function sanitizeString(value: string, key: string): string {
  if (key === "custom_css") return sanitizeCustomCss(value);
  if (key === "custom_css_url") return sanitizeStylesheetUrl(value);
  if (key === "custom_class") return sanitizeCssClassList(value);
  if (key === "map_url") return safeMapUrl(value);
  if (key === "video_url") return safeUrl(value, "image");
  if (IMAGE_FIELDS.has(key)) return safeUrl(value, "image");
  if (LINK_FIELDS.has(key)) return safeUrl(value, "link");

  if (key.includes("color") || key === "bg_color" || key.endsWith("_bg")) {
    return safeColor(value);
  }

  if (key.endsWith("_size") || key.endsWith("_tracking") || key.endsWith("_line_height")) {
    return safeCssLength(value);
  }

  return cleanText(value);
}

function sanitizeValue(value: unknown, key: string, depth: number): unknown {
  if (depth > MAX_DEPTH) return undefined;
  if (value === null) return null;
  if (typeof value === "boolean") return value;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return undefined;
    if (key === "overlay_opacity" || key === "background_overlay_opacity") {
      return Math.min(100, Math.max(0, Math.round(value)));
    }
    if (key === "logo_size") return Math.min(140, Math.max(60, Math.round(value)));
    if (key === "rating") return Math.min(5, Math.max(0, Math.round(value)));
    if (key.endsWith("_size") || key.endsWith("_width") || key.endsWith("_quality")) {
      return Math.min(5000, Math.max(0, Math.round(value)));
    }
    return Math.min(1_000_000, Math.max(-1_000_000, value));
  }

  if (typeof value === "string") return sanitizeString(value, key);

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_ITEMS).map(item => sanitizeValue(item, key, depth + 1));
  }

  if (isPlainObject(value)) {
    const out: Obj = {};
    let count = 0;
    for (const childKey of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(childKey)) continue;
      if (count >= MAX_OBJECT_KEYS) break;
      count += 1;
      if (!/^[a-zA-Z0-9_]{1,64}$/.test(childKey)) continue;
      const sanitized = sanitizeValue(value[childKey], childKey, depth + 1);
      if (sanitized !== undefined) out[childKey] = sanitized;
    }
    return out;
  }

  return undefined;
}

function sanitizeSections(value: unknown): unknown {
  if (!isPlainObject(value)) return {};
  const out: Obj = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key) || !SECTION_KEYS.has(key)) continue;
    if (!isPlainObject(value[key])) continue;
    const sanitized = sanitizeValue(value[key], key, 0);
    if (sanitized !== undefined) out[key] = sanitized;
  }
  return out;
}

function sanitizeTheme(value: unknown): unknown {
  if (!isPlainObject(value)) return {};
  const out: Obj = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (!/^[a-z][a-z0-9_]{0,63}$/.test(key)) continue;
    const raw = value[key];
    if (typeof raw !== "string") continue;

    if (key === "font_heading" || key === "font_body") {
      if (FONT_IDS.has(raw)) out[key] = raw;
      continue;
    }

    if (key === "button_border_radius") {
      if (BUTTON_RADII.has(raw)) out[key] = raw;
      continue;
    }

    if (key.includes("color") || key.endsWith("_bg")) {
      const safe = safeColor(raw);
      if (!raw || safe) out[key] = safe;
      continue;
    }

    if (key.endsWith("_size") || key.endsWith("_tracking") || key.endsWith("_line_height")) {
      if (!raw) {
        out[key] = "";
      } else {
        const safe = safeCssLength(raw);
        if (safe) out[key] = safe;
      }
      continue;
    }

    const sanitized = sanitizeString(raw, key);
    out[key] = sanitized;
  }
  return out;
}

export function sanitizeLandingContent(input: {
  sections?: unknown;
  theme?: unknown;
  template?: unknown;
  visible_sections?: unknown;
  logo_url?: unknown;
}): LandingContentValidation {
  let bytes = 0;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(input)).length;
  } catch {
    return { ok: false, error: "El contenido enviado no es válido." };
  }

  if (bytes > MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      error: `El contenido supera el tamaño máximo permitido (${Math.round(MAX_PAYLOAD_BYTES / 1024)} KB).`,
    };
  }

  // Hoy solo existe la plantilla "creative". Cualquier otro valor se normaliza.
  const template = "creative";

  const visible: string[] = [];
  if (Array.isArray(input.visible_sections)) {
    const seen = new Set<string>();
    for (const item of input.visible_sections.slice(0, MAX_ARRAY_ITEMS)) {
      if (typeof item !== "string" || !SECTION_KEYS.has(item) || seen.has(item)) continue;
      seen.add(item);
      visible.push(item);
    }
  }

  const logoUrl = typeof input.logo_url === "string"
    ? safeUrl(input.logo_url, "image") || null
    : null;

  return {
    ok: true,
    value: {
      sections: sanitizeSections(input.sections),
      theme: sanitizeTheme(input.theme),
      template,
      visible_sections: visible,
      logo_url: logoUrl,
    },
  };
}
