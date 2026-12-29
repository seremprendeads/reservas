import type { LandingSections, LandingTemplate, LandingTheme } from '../types';
import { SECTION_DEFINITIONS } from '../types';
import {
  AVAILABLE_FONTS,
  DEFAULT_SECTIONS,
  DEFAULT_THEME,
  TEMPLATE_STYLES,
  mergeSections,
} from '../config';
import {
  getCssClassIssue,
  getCustomCssIssue,
  sanitizeCssClassList,
  sanitizeCustomCss,
  sanitizeStylesheetUrl,
} from './custom-code';

/**
 * Capa de validación para plantillas JSON.
 *
 * El JSON es solo datos, pero si se aplica sin revisar puede traer enlaces
 * `javascript:`, URLs de mapas arbitrarias, estilos raros o payloads enormes.
 * Esta capa:
 *   - limita tamaño y profundidad;
 *   - acepta solo secciones/campos conocidos;
 *   - valida tipos, colores, tamaños, fuentes, iconos y enums;
 *   - bloquea protocolos peligrosos en URLs;
 *   - ignora scripts personalizados al importar una plantilla;
 *   - no toca la UI ni el flujo normal del constructor.
 */

export const MAX_TEMPLATE_BYTES = 512 * 1024;
export const MAX_TEMPLATE_DEPTH = 24;
export const MAX_ARRAY_ITEMS = 100;

const MAX_TEXT_LENGTH = 10_000;
const MAX_SHORT_TEXT_LENGTH = 500;
const MAX_URL_LENGTH = 2_048;

export interface LandingTemplatePayload {
  template?: LandingTemplate;
  sections?: LandingSections;
  theme?: LandingTheme;
  visible_sections?: string[];
}

export type LandingTemplateValidation =
  | { ok: true; value: LandingTemplatePayload; warnings: string[] }
  | { ok: false; error: string };

type Obj = Record<string, unknown>;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SECTION_KEYS = new Set<string>([
  ...SECTION_DEFINITIONS.map(s => s.key),
  // "maintenance" existe en LandingSections y en DEFAULT_SECTIONS, pero no en
  // SECTION_DEFINITIONS porque no se muestra como sección normal del menú.
  'maintenance',
  'dividers',
  'advanced',
]);
const TEMPLATE_IDS = new Set<string>(Object.keys(TEMPLATE_STYLES));
const FONT_IDS = new Set(AVAILABLE_FONTS.map(f => f.id));

const COMMON_SECTION_KEYS = [
  'background_image',
  'background_fixed',
  'background_position',
  'background_overlay_color',
  'background_overlay_opacity',
];

const EXTRA_SECTION_KEYS: Record<string, string[]> = {
  header: [...COMMON_SECTION_KEYS, 'logo_size'],
  hero: [
    ...COMMON_SECTION_KEYS,
    'logo_caption_weight',
    'logo_caption_italic',
    'logo_caption_transform',
    'cover_position',
  ],
  about: COMMON_SECTION_KEYS,
  about_text: COMMON_SECTION_KEYS,
  main_service: COMMON_SECTION_KEYS,
  secondary_services: COMMON_SECTION_KEYS,
  why_choose_us: COMMON_SECTION_KEYS,
  gallery: COMMON_SECTION_KEYS,
  banner: COMMON_SECTION_KEYS,
  shop_invite: COMMON_SECTION_KEYS,
  testimonials: COMMON_SECTION_KEYS,
  faq: COMMON_SECTION_KEYS,
  cta: ['background_fixed', 'background_position'],
  plans: COMMON_SECTION_KEYS,
  map: COMMON_SECTION_KEYS,
  popup: ['background_position'],
  maintenance: [],
  footer: COMMON_SECTION_KEYS,
  seo_marketing: [],
};

const ARRAY_ITEM_KEYS: Record<string, string[]> = {
  'header.menu_items': ['label', 'href'],
  'secondary_services.items': ['icon', 'image_url', 'title', 'description'],
  'why_choose_us.items': ['icon', 'title', 'subtitle', 'text'],
  'gallery.images': ['url', 'title', 'description'],
  'testimonials.items': ['name', 'text', 'rating', 'image_url'],
  'faq.items': ['question', 'answer'],
  'plans.items': ['name', 'detail', 'image_url', 'bg_color', 'text_color', 'button_color', 'features', 'total', 'button_text'],
  'plans.items[].features': ['icon', 'text', 'price'],
};

const LINK_FIELDS = new Set([
  'href',
  'button_url',
  'google_review_url',
  'primary_button_url',
  'secondary_button_url',
  'canonical_url',
  'business_url',
  'fb_page_url',
]);

const IMAGE_FIELDS = new Set([
  'url',
  'image_url',
  'logo_image_url',
  'logo_url',
  'presentation_image_url',
  'cover_image',
  'background_image',
  'og_image',
  'twitter_image',
  'business_logo',
  'image',
]);

const BUTTON_RADII = new Set([
  '',
  'rounded',
  'rounded-none',
  'rounded-sm',
  'rounded-md',
  'rounded-lg',
  'rounded-xl',
  'rounded-2xl',
  'rounded-3xl',
  'rounded-full',
]);

const ENUMS: Record<string, ReadonlySet<string>> = {
  hero_template: new Set(['centered', 'image', 'video']),
  alignment: new Set(['left', 'center', 'right', 'justify']),
  image_position: new Set(['left', 'right']),
  logo_shape: new Set(['circle', 'square']),
  button_action: new Set(['booking', 'info']),
  mode: new Set(['construction', 'maintenance']),
  button_border_radius: BUTTON_RADII,
};

const MAP_HOSTS = [
  'google.com',
  'google.com.ar',
  'googleapis.com',
  'goo.gl',
  'openstreetmap.org',
  'bing.com',
  'mapbox.com',
  'arcgis.com',
  'yandex.com',
  'yandex.ru',
];

const VIDEO_HOSTS = ['youtube.com', 'youtu.be', 'vimeo.com'];

function isPlainObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function warn(warnings: string[], message: string) {
  if (warnings.length < 20) warnings.push(message);
}

function fieldName(path: string): string {
  const parts = path.split('.');
  const last = parts[parts.length - 1] || '';
  const bracket = last.indexOf('[]');
  return bracket >= 0 ? last.slice(0, bracket) : last;
}

function cleanText(value: string, max: number): string {
  let out = '';
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) continue;
    out += char;
    if (out.length >= max) break;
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
  if (!v) return '';
  if (v.length > 80) return '';
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  if (/^(?:rgb|rgba|hsl|hsla)\(\s*[-+0-9.%\s,/]+\s*\)$/i.test(v)) return v;
  if (/^[a-z]{3,20}$/i.test(v)) return v;
  return '';
}

function safeCssLength(value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (v === 'auto' || v === 'normal') return v;
  if (/^-?(?:\d+|\d*\.\d+)(?:px|rem|em|%|vw|vh|vmin|vmax|pt|ch|ex)?$/i.test(v)) return v;
  return '';
}

function safeBackgroundPosition(value: string): string {
  const v = value.trim();
  if (!v) return '';
  const token = '(?:left|right|top|bottom|center|\\d{1,3}(?:\\.\\d+)?%|\\d{1,4}(?:\\.\\d+)?px)';
  return new RegExp(`^${token}(?:\\s+${token}){0,1}$`, 'i').test(v) ? v : '';
}

function safeWeight(value: string): string {
  return /^(?:normal|bold|[1-9]00)$/i.test(value) ? value : '';
}

function safeItalic(value: string): string {
  return value === 'italic' || value === 'normal' ? value : '';
}

function safeTransform(value: string): string {
  return ['uppercase', 'lowercase', 'capitalize'].includes(value) ? value : '';
}

function safeEmail(value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (v.length > 254) return '';
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) ? v : '';
}

function safePhone(value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (!/^[0-9+\-().\s]{5,40}$/.test(v)) return '';
  return v;
}

function hostMatches(hostname: string, allowed: string[]): boolean {
  const host = hostname.toLowerCase();
  return allowed.some(item => host === item || host.endsWith(`.${item}`));
}

function safeUrl(value: string, kind: 'link' | 'image' | 'map' | 'video'): string {
  const v = value.trim();
  if (!v) return '';
  if (v.length > MAX_URL_LENGTH) return '';
  if (hasControlChars(v)) return '';
  if (/^(?:javascript|data|vbscript|file|blob|about):/i.test(v)) return '';

  if (kind === 'link') {
    if (/^#(?:[A-Za-z0-9_-]+)?$/.test(v)) return v;
    if (/^\/[^/\s]/.test(v)) return v;
    if (/^(?:mailto|tel):[^\s]+$/i.test(v)) return v;
  }

  if (kind === 'image' && /^\/[^/\s]/.test(v)) return v;

  try {
    const url = new URL(v);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (kind === 'map' && !hostMatches(url.hostname, MAP_HOSTS)) return '';
    if (kind === 'video' && !hostMatches(url.hostname, VIDEO_HOSTS)) return '';
    return url.toString();
  } catch {
    return '';
  }
}

function safeMapUrl(value: string): string {
  const match = value.match(/src\s*=\s*["']([^"']+)["']/i);
  return safeUrl(match ? match[1] : value, 'map');
}

function safeVideoUrl(value: string): string {
  return safeUrl(value, 'video');
}

function urlKindForField(field: string): 'link' | 'image' | 'map' | 'video' | null {
  if (field === 'map_url') return 'map';
  if (field === 'video_url') return 'video';
  if (IMAGE_FIELDS.has(field)) return 'image';
  if (LINK_FIELDS.has(field)) return 'link';
  return null;
}

function sanitizeNumber(path: string, value: number): number {
  const field = fieldName(path);
  if (field === 'overlay_opacity' || field === 'background_overlay_opacity') {
    return Math.min(100, Math.max(0, Math.round(value)));
  }
  if (field === 'logo_size') return Math.min(140, Math.max(60, Math.round(value)));
  if (field === 'rating') return Math.min(5, Math.max(0, Math.round(value)));
  if (field.endsWith('_size') || field.endsWith('_width') || field.endsWith('_quality')) {
    return Math.min(5000, Math.max(0, Math.round(value)));
  }
  return Math.min(1_000_000, Math.max(-1_000_000, value));
}

function sanitizeScalar(value: unknown, path: string, warnings: string[]): unknown {
  if (value === null) return null;

  if (typeof value === 'boolean') return value;

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return undefined;
    return sanitizeNumber(path, value);
  }

  if (typeof value !== 'string') return undefined;

  const field = fieldName(path);

  if (path.endsWith('custom_head_scripts') || path.endsWith('custom_body_scripts')) {
    if (value.trim()) warn(warnings, 'Se ignoraron scripts personalizados incluidos en la plantilla.');
    return '';
  }

  if (field === 'custom_css') {
    const issue = getCustomCssIssue(value);
    if (issue) {
      warn(warnings, `CSS personalizado inválido en "${path}": ${issue}`);
      return '';
    }
    return sanitizeCustomCss(value);
  }

  if (field === 'custom_css_url') {
    const safe = sanitizeStylesheetUrl(value);
    if (value.trim() && !safe) warn(warnings, `URL de hoja de estilos inválida en "${path}".`);
    return safe;
  }

  if (field === 'custom_class') {
    const issue = getCssClassIssue(value);
    if (issue) {
      warn(warnings, `Clases CSS inválidas en "${path}": ${issue}`);
      return '';
    }
    return sanitizeCssClassList(value);
  }

  const enumValues = ENUMS[field];
  if (enumValues) return enumValues.has(value) ? value : undefined;

  const urlKind = urlKindForField(field);
  if (urlKind) {
    const safe = urlKind === 'map'
      ? safeMapUrl(value)
      : urlKind === 'video'
        ? safeVideoUrl(value)
        : safeUrl(value, urlKind);
    if (value.trim() && !safe) warn(warnings, `URL no permitida en "${path}".`);
    return safe;
  }

  if (field === 'email') {
    const safe = safeEmail(value);
    if (value.trim() && !safe) warn(warnings, `Email inválido en "${path}".`);
    return safe;
  }

  if (field === 'phone' || field === 'whatsapp') {
    const safe = safePhone(value);
    if (value.trim() && !safe) warn(warnings, `Teléfono inválido en "${path}".`);
    return safe;
  }

  if (field.includes('color') || field === 'bg_color' || field.endsWith('_bg')) {
    const safe = safeColor(value);
    if (value.trim() && !safe) {
      warn(warnings, `Color inválido en "${path}".`);
      return undefined;
    }
    return safe;
  }

  if (field === 'font_heading' || field === 'font_body') {
    if (!value) return '';
    if (FONT_IDS.has(value)) return value;
    warn(warnings, `Tipografía no permitida en "${path}".`);
    return undefined;
  }

  if (field.endsWith('_weight')) {
    if (!value) return '';
    const safe = safeWeight(value);
    if (!safe) warn(warnings, `Peso de fuente inválido en "${path}".`);
    return safe || undefined;
  }

  if (field.endsWith('_italic')) {
    if (!value) return '';
    const safe = safeItalic(value);
    return safe || undefined;
  }

  if (field.endsWith('_transform')) {
    if (!value) return '';
    const safe = safeTransform(value);
    return safe || undefined;
  }

  if (
    field.endsWith('_size') ||
    field.endsWith('_tracking') ||
    field.endsWith('_line_height') ||
    field === 'logo_size'
  ) {
    if (!value) return '';
    const safe = safeCssLength(value);
    if (!safe) warn(warnings, `Tamaño inválido en "${path}".`);
    return safe || undefined;
  }

  if (field === 'background_position' || field === 'cover_position') {
    if (!value) return '';
    const safe = safeBackgroundPosition(value);
    if (!safe) warn(warnings, `Posición inválida en "${path}".`);
    return safe || undefined;
  }

  if (field === 'icon') {
    if (!value) return '';
    return /^[A-Za-z0-9]{1,40}$/.test(value) ? value : undefined;
  }

  const max = field === 'description' || field === 'answer' || field === 'text'
    ? MAX_TEXT_LENGTH
    : field === 'title' || field === 'name' || field === 'label'
      ? MAX_SHORT_TEXT_LENGTH
      : MAX_TEXT_LENGTH;
  return cleanText(value, max);
}

function sanitizeArray(value: unknown, path: string, warnings: string[]): unknown[] {
  if (!Array.isArray(value)) return [];

  const allowedItems = value.slice(0, MAX_ARRAY_ITEMS);
  if (value.length > MAX_ARRAY_ITEMS) {
    warn(warnings, `La lista "${path}" supera el máximo de ${MAX_ARRAY_ITEMS} elementos.`);
  }

  const itemKeys = ARRAY_ITEM_KEYS[path];
  const out: unknown[] = [];

  for (const item of allowedItems) {
    if (!itemKeys) {
      if (typeof item === 'string') out.push(cleanText(item, MAX_TEXT_LENGTH));
      else warn(warnings, `Elemento inválido ignorado en "${path}".`);
      continue;
    }

    if (!isPlainObject(item)) {
      warn(warnings, `Elemento inválido ignorado en "${path}".`);
      continue;
    }

    const clean: Obj = {};
    for (const key of Object.keys(item)) {
      if (FORBIDDEN_KEYS.has(key) || !itemKeys.includes(key)) {
        warn(warnings, `Campo no permitido ignorado en "${path}" (${key}).`);
        continue;
      }
      const itemPath = `${path}[].${key}`;
      if (key === 'features' && Array.isArray(item[key])) {
        clean[key] = sanitizeArray(item[key], itemPath, warnings);
      } else {
        const sanitized = sanitizeScalar(item[key], itemPath, warnings);
        if (sanitized !== undefined) clean[key] = sanitized;
      }
    }
    out.push(clean);
  }

  return out;
}

function sanitizeObject(input: Obj, template: unknown, path: string, warnings: string[]): unknown {
  if (Array.isArray(template)) return sanitizeArray(input, path, warnings);

  if (!isPlainObject(template)) return sanitizeScalar(input, path, warnings);

  const allowed = new Set(Object.keys(template));
  for (const extra of EXTRA_SECTION_KEYS[path] || []) allowed.add(extra);

  const out: Obj = {};
  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key) || !allowed.has(key)) {
      warn(warnings, `Campo no permitido ignorado en "${path}" (${key}).`);
      continue;
    }
    const value = input[key];
    const childPath = `${path}.${key}`;
    if (key === 'features' && Array.isArray(value)) {
      out[key] = sanitizeArray(value, childPath, warnings);
      continue;
    }
    const sanitized = sanitizeValue(template[key], value, childPath, warnings);
    if (sanitized !== undefined) out[key] = sanitized;
  }
  return out;
}

function sanitizeValue(template: unknown, value: unknown, path: string, warnings: string[]): unknown {
  if (Array.isArray(template)) return sanitizeArray(value, path, warnings);
  if (isPlainObject(template)) {
    if (!isPlainObject(value)) {
      warn(warnings, `Valor inválido ignorado en "${path}".`);
      return undefined;
    }
    return sanitizeObject(value, template, path, warnings);
  }
  return sanitizeScalar(value, path, warnings);
}

function normalizeHero(hero: Obj): Obj {
  const raw = hero.hero_template;
  const template = typeof raw === 'string' && ['centered', 'image', 'video'].includes(raw)
    ? raw
    : 'centered';

  const merged: Obj = {
    ...(DEFAULT_SECTIONS.hero as unknown as Obj),
    ...hero,
    hero_template: template,
  };

  if (template === 'image' && !Object.prototype.hasOwnProperty.call(hero, 'cover_image')) {
    merged.cover_image = null;
  }
  if (template === 'video' && !Object.prototype.hasOwnProperty.call(hero, 'video_url')) {
    merged.video_url = '';
  }
  return merged;
}

function sanitizeSections(input: Obj, warnings: string[]): LandingSections {
  const out: Obj = {};

  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key)) {
      warn(warnings, `Campo no permitido ignorado: ${key}.`);
      continue;
    }
    if (!SECTION_KEYS.has(key)) {
      warn(warnings, `Sección desconocida ignorada: ${key}.`);
      continue;
    }

    const value = input[key];
    if (!isPlainObject(value)) {
      warn(warnings, `Sección inválida ignorada: ${key}.`);
      continue;
    }

    const template = (DEFAULT_SECTIONS as unknown as Obj)[key];
    let sectionValue = value;
    if (key === 'banner') {
      const normalized = { ...value };
      if (
        typeof normalized.text === 'string' &&
        !(typeof normalized.description === 'string' && normalized.description.trim())
      ) {
        normalized.description = normalized.text;
      }
      delete normalized.text;
      sectionValue = normalized;
    }
    const sanitized = sanitizeObject(sectionValue, template, key, warnings);
    if (isPlainObject(sanitized)) out[key] = sanitized;
  }

  if (isPlainObject(out.hero)) out.hero = normalizeHero(out.hero);

  return mergeSections(out as Partial<LandingSections>);
}

function isAllowedThemeKey(key: string): boolean {
  if (Object.prototype.hasOwnProperty.call(DEFAULT_THEME, key)) return true;
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(key)) return false;
  return /(?:_color|_bg|_size|_weight|_italic|_transform|_tracking|_line_height|_gradient_enabled|_gradient_from|_gradient_mid|_gradient_to|_gradient_angle)$/.test(key);
}

function sanitizeTheme(input: Obj, warnings: string[]): LandingTheme {
  const out: Obj = {};

  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key) || !isAllowedThemeKey(key)) {
      warn(warnings, `Campo de tema no permitido ignorado: ${key}.`);
      continue;
    }

    const raw = input[key];
    if (typeof raw !== 'string') {
      warn(warnings, `Valor de tema inválido ignorado: ${key}.`);
      continue;
    }

    if (key === 'font_heading' || key === 'font_body') {
      if (!raw) continue;
      if (FONT_IDS.has(raw)) {
        out[key] = raw;
      } else {
        warn(warnings, `Tipografía no permitida en el tema: ${key}.`);
      }
      continue;
    }

    if (key === 'button_border_radius') {
      if (!BUTTON_RADII.has(raw)) {
        warn(warnings, `Radio de botón no permitido: ${raw}.`);
      } else {
        out[key] = raw;
      }
      continue;
    }

    if (key.endsWith('_gradient_from') || key.endsWith('_gradient_mid') || key.endsWith('_gradient_to')) {
      const safe = safeColor(raw);
      if (!raw || safe) out[key] = safe;
      else warn(warnings, `Color inválido en el tema: ${key}.`);
      continue;
    }

    if (key.endsWith('_gradient_angle')) {
      if (!raw) {
        out[key] = '';
      } else {
        const n = Number(raw);
        if (Number.isFinite(n)) out[key] = String(Math.min(360, Math.max(0, Math.round(n))));
        else warn(warnings, `Ángulo inválido en el tema: ${key}.`);
      }
      continue;
    }

    if (key.endsWith('_gradient_enabled')) {
      out[key] = raw === '1' ? '1' : '';
      continue;
    }

    if (key.includes('color') || key.endsWith('_bg')) {
      const safe = safeColor(raw);
      if (!raw || safe) out[key] = safe;
      else warn(warnings, `Color inválido en el tema: ${key}.`);
      continue;
    }

    if (key.endsWith('_weight')) {
      if (!raw) out[key] = '';
      else {
        const safe = safeWeight(raw);
        if (safe) out[key] = safe;
        else warn(warnings, `Peso de fuente inválido en el tema: ${key}.`);
      }
      continue;
    }

    if (key.endsWith('_italic')) {
      if (!raw) out[key] = '';
      else {
        const safe = safeItalic(raw);
        if (safe) out[key] = safe;
      }
      continue;
    }

    if (key.endsWith('_transform')) {
      if (!raw) out[key] = '';
      else {
        const safe = safeTransform(raw);
        if (safe) out[key] = safe;
      }
      continue;
    }

    if (key.endsWith('_size') || key.endsWith('_tracking') || key.endsWith('_line_height')) {
      if (!raw) out[key] = '';
      else {
        const safe = safeCssLength(raw);
        if (safe) out[key] = safe;
        else warn(warnings, `Tamaño inválido en el tema: ${key}.`);
      }
      continue;
    }

    out[key] = cleanText(raw, 200);
  }

  return { ...DEFAULT_THEME, ...out } as LandingTheme;
}

function checkDepth(value: unknown): boolean {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    if (current.depth > MAX_TEMPLATE_DEPTH) return false;
    if (Array.isArray(current.value)) {
      for (const item of current.value) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
    } else if (isPlainObject(current.value)) {
      for (const key of Object.keys(current.value)) {
        stack.push({ value: current.value[key], depth: current.depth + 1 });
      }
    }
  }
  return true;
}

export function validateLandingTemplate(raw: unknown): LandingTemplateValidation {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'La plantilla debe ser un objeto JSON.' };
  }

  if (!checkDepth(raw)) {
    return { ok: false, error: 'La plantilla tiene demasiados niveles de anidación.' };
  }

  const warnings: string[] = [];
  const value: LandingTemplatePayload = {};
  let recognized = false;

  if (Object.prototype.hasOwnProperty.call(raw, 'template')) {
    recognized = true;
    if (typeof raw.template === 'string' && TEMPLATE_IDS.has(raw.template)) {
      value.template = raw.template as LandingTemplate;
    } else {
      warn(warnings, 'Plantilla desconocida ignorada.');
    }
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'sections')) {
    recognized = true;
    if (isPlainObject(raw.sections)) {
      value.sections = sanitizeSections(raw.sections, warnings);
    } else {
      warn(warnings, 'El campo "sections" no es un objeto válido; se ignoró.');
    }
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'theme')) {
    recognized = true;
    if (isPlainObject(raw.theme)) {
      value.theme = sanitizeTheme(raw.theme, warnings);
    } else {
      warn(warnings, 'El campo "theme" no es un objeto válido; se ignoró.');
    }
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'visible_sections')) {
    recognized = true;
    if (Array.isArray(raw.visible_sections)) {
      const seen = new Set<string>();
      const visible: string[] = [];
      for (const item of raw.visible_sections.slice(0, MAX_ARRAY_ITEMS)) {
        if (typeof item !== 'string' || !SECTION_KEYS.has(item)) {
          warn(warnings, `Sección visible desconocida ignorada: ${String(item)}.`);
          continue;
        }
        if (!seen.has(item)) {
          seen.add(item);
          visible.push(item);
        }
      }
      value.visible_sections = visible;
    } else {
      warn(warnings, 'El campo "visible_sections" no es una lista válida; se ignoró.');
    }
  }

  if (!recognized) {
    return {
      ok: false,
      error: 'El JSON no contiene "template", "sections", "theme" ni "visible_sections".',
    };
  }

  return { ok: true, value, warnings };
}

export function parseLandingTemplateJson(text: string): LandingTemplateValidation {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: 'Pegá el JSON primero.' };

  const bytes = new TextEncoder().encode(trimmed).length;
  if (bytes > MAX_TEMPLATE_BYTES) {
    return {
      ok: false,
      error: `El JSON supera el tamaño máximo permitido (${Math.round(MAX_TEMPLATE_BYTES / 1024)} KB).`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'JSON inválido.' };
  }

  return validateLandingTemplate(parsed);
}
