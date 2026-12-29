/**
 * Sincroniza lo relevante de la landing (tema + identidad de marca) hacia
 * el branding (Reservas), la Bio y la paleta de la Tienda.
 *
 * Copia colores, tipografías, logo, título, subtítulo y fondo de marca. Si la
 * landing no trae identidad, conserva la que ya tenga cada módulo. El cliente
 * puede seguir editando cada módulo después de aplicar una plantilla JSON.
 *
 * Todo lo que sale de acá pasa por `normalizarBranding()` (que a su vez
 * valida `shop_config`) para no abrir una vía de inyección CSS.
 */

import {
  cleanText,
  normalizarBranding,
  safeColor,
  safeImageUrl,
  type BrandingValue,
} from "./branding.ts";
import { bioFontStack, isAllowedBrandingFont } from "./fonts.ts";

type Obj = Record<string, unknown>;

const PRIMARY_FALLBACK = "#059669";
const BG_FALLBACK = "#ffffff";
const TEXT_FALLBACK = "#111827";
const DEFAULT_HEADING = "Newsreader";
const DEFAULT_BODY = "Inter";

export interface ThemeSyncBio {
  primary_color: string;
  headingStack: string;
  bodyStack: string;
  name: string;
  description: string;
  avatar_url: string;
}

export interface ThemeSyncResultOk {
  ok: true;
  branding: BrandingValue;
  bio: ThemeSyncBio;
}

export type ThemeSyncResult =
  | ThemeSyncResultOk
  | { ok: false; error: string };

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pick(theme: Obj, keys: string[]): string {
  for (const key of keys) {
    const value = theme[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function hex6(value: string): string | null {
  let hex = value.trim().replace(/^#/, "");
  if (hex.length === 3 || hex.length === 4) {
    hex = hex.slice(0, 3).split("").map((c) => c + c).join("");
  }
  if (hex.length === 6 && /^[0-9a-f]{6}$/i.test(hex)) return hex;
  return null;
}

function darken(color: string): string {
  const hex = hex6(color);
  if (!hex) return color;
  const n = parseInt(hex, 16);
  const r = Math.max(0, (n >> 16) - 24);
  const g = Math.max(0, ((n >> 8) & 0xff) - 24);
  const b = Math.max(0, (n & 0xff) - 24);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function alpha(color: string, opacity: number, fallback: string): string {
  const hex = hex6(color);
  if (!hex) return fallback;
  const n = parseInt(hex, 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

interface SyncValues {
  primary: string;
  background: string;
  text: string;
  muted: string;
  cardBg: string;
  heading: string;
  body: string;
}

function extractSyncValues(themeRaw: Obj): SyncValues {
  const primary = safeColor(pick(themeRaw, ["primary_color"]), PRIMARY_FALLBACK);
  const background = safeColor(pick(themeRaw, ["bg_color", "background_color"]), BG_FALLBACK);
  const text = safeColor(pick(themeRaw, ["text_color"]), TEXT_FALLBACK);

  const mutedRaw = pick(themeRaw, [
    "about_text_color",
    "secondary_services_text_color",
    "faq_text_color",
    "plans_text_color",
    "why_choose_us_text_color",
    "muted_color",
  ]);
  const muted = mutedRaw ? safeColor(mutedRaw, text) : text;

  const cardRaw = pick(themeRaw, [
    "plans_card_bg_color",
    "secondary_services_card_bg_color",
    "about_text_bg_color",
    "about_bg_color",
    "card_bg_color",
  ]);
  const cardBg = cardRaw ? safeColor(cardRaw, background) : background;

  const headingRaw = pick(themeRaw, ["font_heading"]);
  const heading = isAllowedBrandingFont(headingRaw) ? headingRaw : DEFAULT_HEADING;
  const bodyRaw = pick(themeRaw, ["font_body"]);
  const body = isAllowedBrandingFont(bodyRaw) ? bodyRaw : DEFAULT_BODY;

  return { primary, background, text, muted, cardBg, heading, body };
}

interface SyncIdentity {
  logo: string;
  logoShape: string;
  title: string;
  description: string;
  background: string;
}

function extractIdentity(sectionsRaw: unknown, landingLogoRaw: unknown): SyncIdentity {
  const sections = isObj(sectionsRaw) ? sectionsRaw : {};
  const header = isObj(sections.header) ? sections.header : {};
  const hero = isObj(sections.hero) ? sections.hero : {};
  const footer = isObj(sections.footer) ? sections.footer : {};

  const logo = safeImageUrl(header.logo_image_url)
    || safeImageUrl(hero.logo_url)
    || safeImageUrl(landingLogoRaw);
  const logoShape = header.logo_shape === "square"
    ? "square"
    : header.logo_shape === "circle"
    ? "circle"
    : "";
  const title = cleanText(header.logo_title, 120) || cleanText(footer.logo_title, 120);
  const description = cleanText(header.logo_description, 200)
    || cleanText(footer.logo_description, 200);
  const background = safeImageUrl(hero.background_image);

  return { logo, logoShape, title, description, background };
}

export function buildBrandingSync(
  themeRaw: unknown,
  existingRaw: unknown,
  sectionsRaw?: unknown,
  landingLogoRaw?: unknown,
): ThemeSyncResult {
  if (!isObj(themeRaw)) return { ok: false, error: "Tema inválido." };

  const { primary, background, text, muted, cardBg, heading, body } = extractSyncValues(themeRaw);

  const primaryHover = darken(primary);
  const primaryLight = alpha(primary, 0.12, cardBg);
  const border = alpha(text, 0.16, "rgba(128, 128, 128, 0.25)");

  const existing = isObj(existingRaw) ? existingRaw : {};
  const existingShop = isObj(existing.shop_config) ? existing.shop_config : {};
  const existingShopColors = isObj(existingShop.colors) ? existingShop.colors : {};
  const identity = extractIdentity(sectionsRaw, landingLogoRaw);

  const existingLogo = typeof existing.logo_url === "string" ? existing.logo_url : "";
  const existingShape = existing.logo_shape === "square" ? "square" : "circle";
  const existingTitle = typeof existing.title === "string" ? existing.title : "";
  const existingSubtitle = typeof existing.subtitle === "string" ? existing.subtitle : "";
  const existingBackground = typeof existing.background_image_url === "string"
    ? existing.background_image_url
    : "";

  const mergedShop: Obj = {
    ...existingShop,
    colors: {
      ...existingShopColors,
      primary,
      primary_hover: primaryHover,
      primary_light: primaryLight,
      background,
      card_bg: cardBg,
      text,
      text_muted: muted,
      border,
    },
  };

  const merged: Obj = {
    ...existing,
    logo_url: identity.logo || existingLogo,
    logo_shape: identity.logoShape || existingShape,
    title: identity.title || existingTitle,
    subtitle: identity.description || existingSubtitle,
    background_image_url: identity.background || existingBackground,
    primary_color: primary,
    background_color: background,
    card_bg_color: cardBg,
    text_color: text,
    muted_color: muted,
    caption_color: muted,
    overlay_color: background,
    header_color: cardBg,
    header_title_color: text,
    header_description_color: muted,
    main_title_color: text,
    main_description_color: muted,
    font_heading: heading,
    font_body: body,
    shop_config: mergedShop,
  };

  const normalized = normalizarBranding(merged);
  if (!normalized.ok) return { ok: false, error: normalized.error };

  return {
    ok: true,
    branding: normalized.value,
    bio: {
      primary_color: normalized.value.primary_color,
      headingStack: bioFontStack(heading, "heading"),
      bodyStack: bioFontStack(body, "body"),
      name: identity.title,
      description: identity.description,
      avatar_url: identity.logo,
    },
  };
}

export function mergeBioTextStyles(
  raw: unknown,
  headingStack: string,
  bodyStack: string,
): Obj {
  const base: Obj = isObj(raw) ? { ...raw } : {};

  const apply = (slot: string, stack: string) => {
    const current: Obj = isObj(base[slot]) ? { ...(base[slot] as Obj) } : {};
    current.fontFamily = stack;
    base[slot] = current;
  };

  apply("title", headingStack);
  apply("description", bodyStack);
  apply("text", bodyStack);
  apply("links", bodyStack);

  return base;
}
