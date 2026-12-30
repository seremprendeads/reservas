export const DEMO_GALLERY_COUNT = 6;
export const DEMO_PRODUCT_KEYS = ["demo-1", "demo-2", "demo-3"] as const;
export const DEMO_MAX_EXTRA_PRODUCT_IMAGES = 4;
export const DEMO_MAX_TEMPLATE_BYTES = 512 * 1024;
export const DEMO_MAX_DEPTH = 24;

const MAX_URL_LENGTH = 2048;
const MAX_SHORT_TEXT = 200;
const MAX_LONG_TEXT = 5000;

const ALLOWED_HOSTS = new Set(["images.unsplash.com", "images.pexels.com"]);
const ALLOWED_PRODUCT_KEYS = new Set<string>(DEMO_PRODUCT_KEYS);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

type Obj = Record<string, unknown>;

export interface DemoGalleryImage {
  url: string;
  title: string;
  description: string;
}

export interface DemoLanding {
  logo_url: string | null;
  background_image_url: string | null;
  gallery: DemoGalleryImage[];
}

export interface DemoBranding {
  logo_url: string;
  background_image_url: string;
}

export interface DemoBio {
  avatar_url: string;
  bg_image_url: string;
}

export interface DemoProduct {
  demo_key: string;
  name: string;
  description: string;
  price: number;
  image: string;
  images: string[];
}

export interface DemoBlock {
  landing: DemoLanding;
  branding: DemoBranding;
  bio: DemoBio;
  products: DemoProduct[];
}

export type DemoValidation =
  | { ok: true; value: DemoBlock }
  | { ok: false; error: string };

export type DemoParseResult =
  | { ok: true; demo: DemoBlock | null }
  | { ok: false; error: string };

function isObject(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 32 || code === 127 || value[i] === "\\") return true;
  }
  return false;
}

export function normalizeDemoImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  if (hasUnsafeUrlChars(raw)) return null;
  if (!/^https:\/\/images\.(?:unsplash|pexels)\.com(?:$|[/?#])/i.test(raw)) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password || url.port) return null;
    if (!ALLOWED_HOSTS.has(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isAllowedDemoImageUrl(value: unknown): value is string {
  return normalizeDemoImageUrl(value) !== null;
}

function cleanText(value: unknown, max: number): string {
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

function checkDepth(value: unknown): boolean {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    if (current.depth > DEMO_MAX_DEPTH) return false;
    if (Array.isArray(current.value)) {
      for (const item of current.value) stack.push({ value: item, depth: current.depth + 1 });
    } else if (isObject(current.value)) {
      for (const key of Object.keys(current.value)) {
        if (FORBIDDEN_KEYS.has(key)) continue;
        stack.push({ value: current.value[key], depth: current.depth + 1 });
      }
    }
  }
  return true;
}

function requiredImage(value: unknown, label: string): { ok: true; url: string } | { ok: false; error: string } {
  const url = normalizeDemoImageUrl(value);
  if (!url) {
    return {
      ok: false,
      error: `${label}: usá una URL HTTPS de images.unsplash.com o images.pexels.com, sin puertos, usuario ni parámetros peligrosos.`,
    };
  }
  return { ok: true, url };
}

function optionalLandingImage(value: unknown, label: string): { ok: true; url: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") return { ok: true, url: null };
  return requiredImage(value, label);
}

function parseGallery(
  landingRaw: Obj,
  templateSections: Obj | null,
): { ok: true; gallery: DemoGalleryImage[] } | { ok: false; error: string } {
  let rawGallery: unknown = landingRaw.gallery;
  if (rawGallery === undefined) {
    const gallerySection = templateSections && isObject(templateSections.gallery) ? templateSections.gallery : null;
    rawGallery = gallerySection?.images;
  }

  if (!Array.isArray(rawGallery)) {
    return { ok: false, error: "El bloque demo debe incluir demo.landing.gallery con 6 imágenes." };
  }
  if (rawGallery.length !== DEMO_GALLERY_COUNT) {
    return { ok: false, error: `La galería demo debe tener exactamente ${DEMO_GALLERY_COUNT} imágenes.` };
  }

  const templateImages = templateSections && isObject(templateSections.gallery) && Array.isArray(templateSections.gallery.images)
    ? templateSections.gallery.images
    : [];

  const gallery: DemoGalleryImage[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < rawGallery.length; i += 1) {
    const item = rawGallery[i];
    let rawUrl: unknown;
    let title = "";
    let description = "";
    if (typeof item === "string") {
      rawUrl = item;
      const match = templateImages.find((candidate) => isObject(candidate) && candidate.url === item);
      if (isObject(match)) {
        title = cleanText(match.title, MAX_SHORT_TEXT);
        description = cleanText(match.description, MAX_LONG_TEXT);
      }
    } else if (isObject(item)) {
      rawUrl = item.url;
      title = cleanText(item.title, MAX_SHORT_TEXT);
      description = cleanText(item.description, MAX_LONG_TEXT);
    } else {
      return { ok: false, error: `La imagen ${i + 1} de la galería demo no es válida.` };
    }

    const checked = requiredImage(rawUrl, `Galería demo ${i + 1}`);
    if (!checked.ok) return checked;
    if (seen.has(checked.url)) {
      return { ok: false, error: "La galería demo no puede repetir URLs." };
    }
    seen.add(checked.url);
    gallery.push({ url: checked.url, title, description });
  }

  return { ok: true, gallery };
}

function parseProducts(raw: unknown): { ok: true; products: DemoProduct[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "El bloque demo debe incluir 3 productos en demo.products." };
  }
  if (raw.length !== DEMO_PRODUCT_KEYS.length) {
    return { ok: false, error: `El bloque demo debe incluir exactamente ${DEMO_PRODUCT_KEYS.length} productos.` };
  }

  const byKey = new Map<string, DemoProduct>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isObject(item)) return { ok: false, error: `El producto demo ${i + 1} no es un objeto válido.` };

    const key = typeof item.demo_key === "string" ? item.demo_key.trim() : "";
    if (!ALLOWED_PRODUCT_KEYS.has(key)) {
      return { ok: false, error: "demo_key debe ser demo-1, demo-2 o demo-3." };
    }
    if (byKey.has(key)) return { ok: false, error: `demo_key repetido: ${key}.` };

    const name = cleanText(item.name, MAX_SHORT_TEXT);
    if (!name) return { ok: false, error: `${key} debe tener un nombre.` };

    if (typeof item.price !== "number" || !Number.isFinite(item.price) || item.price < 0 || item.price > 1_000_000_000) {
      return { ok: false, error: `${key} debe tener un precio numérico no negativo.` };
    }

    const image = requiredImage(item.image, `${key}: imagen principal`);
    if (!image.ok) return image;

    let extraRaw: unknown = item.images;
    if (extraRaw === undefined || extraRaw === null) extraRaw = [];
    if (!Array.isArray(extraRaw)) return { ok: false, error: `${key}: images debe ser una lista.` };
    if (extraRaw.length > DEMO_MAX_EXTRA_PRODUCT_IMAGES) {
      return { ok: false, error: `${key}: admite hasta ${DEMO_MAX_EXTRA_PRODUCT_IMAGES} imágenes adicionales.` };
    }

    const seen = new Set<string>([image.url]);
    const images: string[] = [];
    for (let j = 0; j < extraRaw.length; j += 1) {
      const extra = requiredImage(extraRaw[j], `${key}: imagen adicional ${j + 1}`);
      if (!extra.ok) return extra;
      if (seen.has(extra.url)) return { ok: false, error: `${key}: las imágenes no pueden repetirse.` };
      seen.add(extra.url);
      images.push(extra.url);
    }

    byKey.set(key, {
      demo_key: key,
      name,
      description: cleanText(item.description, MAX_LONG_TEXT),
      price: Math.round(item.price * 100) / 100,
      image: image.url,
      images,
    });
  }

  const products = DEMO_PRODUCT_KEYS.map((key) => byKey.get(key));
  if (products.some((product) => !product)) {
    return { ok: false, error: "Faltan productos demo: se requieren demo-1, demo-2 y demo-3." };
  }
  return { ok: true, products: products as DemoProduct[] };
}

export function validateDemoTemplate(raw: unknown): DemoValidation {
  if (!isObject(raw)) return { ok: false, error: "La plantilla debe ser un objeto JSON." };

  let bytes = 0;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(raw)).length;
  } catch {
    return { ok: false, error: "El contenido demo no es válido." };
  }
  if (bytes > DEMO_MAX_TEMPLATE_BYTES) {
    return { ok: false, error: `El JSON supera el tamaño máximo permitido (${Math.round(DEMO_MAX_TEMPLATE_BYTES / 1024)} KB).` };
  }
  if (!checkDepth(raw)) return { ok: false, error: "La plantilla tiene demasiados niveles de anidación." };

  const demoRaw = raw.demo;
  if (!isObject(demoRaw)) return { ok: false, error: "El bloque demo es obligatorio y debe ser un objeto." };

  const templateSections = isObject(raw.sections) ? raw.sections : null;
  const landingRaw = isObject(demoRaw.landing) ? demoRaw.landing : {};

  const gallery = parseGallery(landingRaw, templateSections);
  if (!gallery.ok) return gallery;

  const landingLogo = optionalLandingImage(landingRaw.logo_url, "Logo de la landing demo");
  if (!landingLogo.ok) return landingLogo;

  const landingBackground = optionalLandingImage(landingRaw.background_image_url, "Fondo de la landing demo");
  if (!landingBackground.ok) return landingBackground;

  if (!isObject(demoRaw.branding)) return { ok: false, error: "El bloque demo debe incluir demo.branding." };
  const brandingBackground = requiredImage(demoRaw.branding.background_image_url, "Branding: fondo");
  if (!brandingBackground.ok) return brandingBackground;
  const brandingLogo = optionalLandingImage(demoRaw.branding.logo_url, "Branding: logo");
  if (!brandingLogo.ok) return brandingLogo;

  if (!isObject(demoRaw.bio)) return { ok: false, error: "El bloque demo debe incluir demo.bio." };
  const bioBackground = requiredImage(
    demoRaw.bio.bg_image_url ?? demoRaw.bio.background_image_url,
    "Bio: fondo",
  );
  if (!bioBackground.ok) return bioBackground;
  const bioAvatar = optionalLandingImage(demoRaw.bio.avatar_url, "Bio: avatar");
  if (!bioAvatar.ok) return bioAvatar;

  const products = parseProducts(demoRaw.products);
  if (!products.ok) return products;

  return {
    ok: true,
    value: {
      landing: {
        logo_url: landingLogo.url,
        background_image_url: landingBackground.url,
        gallery: gallery.gallery,
      },
      branding: {
        logo_url: brandingLogo.url ?? brandingBackground.url,
        background_image_url: brandingBackground.url,
      },
      bio: {
        avatar_url: bioAvatar.url ?? bioBackground.url,
        bg_image_url: bioBackground.url,
      },
      products: products.products,
    },
  };
}

export function parseDemoTemplateJson(text: string): DemoParseResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Pegá el JSON primero." };

  const bytes = new TextEncoder().encode(trimmed).length;
  if (bytes > DEMO_MAX_TEMPLATE_BYTES) {
    return { ok: false, error: `El JSON supera el tamaño máximo permitido (${Math.round(DEMO_MAX_TEMPLATE_BYTES / 1024)} KB).` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "JSON inválido." };
  }

  if (!isObject(parsed)) return { ok: false, error: "La plantilla debe ser un objeto JSON." };
  if (!Object.prototype.hasOwnProperty.call(parsed, "demo") || parsed.demo === null) {
    return { ok: true, demo: null };
  }

  const result = validateDemoTemplate(parsed);
  if (!result.ok) return result;
  return { ok: true, demo: result.value };
}

export interface TemplateBackgrounds {
  branding_background_url: string | null;
  bio_background_url: string | null;
}

export type TemplateBackgroundsValidation =
  | { ok: true; value: TemplateBackgrounds }
  | { ok: false; error: string };

function optionalHttpsUrl(
  value: unknown,
  label: string,
): { ok: true; url: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, url: null };
  if (typeof value !== "string") {
    return { ok: false, error: `${label} debe ser una URL HTTPS o null.` };
  }
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, url: null };
  if (trimmed.length > MAX_URL_LENGTH) {
    return { ok: false, error: `${label} supera el largo máximo permitido.` };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: `${label} no es una URL válida.` };
  }
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
    return { ok: false, error: `${label} debe ser una URL HTTPS pública.` };
  }
  return { ok: true, url: trimmed };
}

export function validateTemplateBackgrounds(raw: unknown): TemplateBackgroundsValidation {
  if (!isObject(raw)) return { ok: false, error: "La plantilla debe ser un objeto JSON." };

  const branding = optionalHttpsUrl(raw.branding_background_url, "Fondo de Reservas");
  if (!branding.ok) return branding;
  const bio = optionalHttpsUrl(raw.bio_background_url, "Fondo de Bio");
  if (!bio.ok) return bio;

  return {
    ok: true,
    value: {
      branding_background_url: branding.url,
      bio_background_url: bio.url,
    },
  };
}
