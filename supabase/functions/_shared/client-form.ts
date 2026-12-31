/**
 * Validación server-side del "Formulario para generar la web con IA".
 *
 * El formulario es un borrador libre que antes solo vivía en localStorage.
 * Ahora se guarda por negocio y viaja en los backups, así que acotamos
 * tamaño, profundidad, cantidad de claves y caracteres de control.
 */

const MAX_DEPTH = 8;
const MAX_ARRAY_ITEMS = 60;
const MAX_OBJECT_KEYS = 200;
const MAX_STRING_LENGTH = 10_000;
const MAX_SOURCE_BYTES = 512 * 1024;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const KEY_RE = /^[a-zA-Z0-9_]{1,64}$/;

type Obj = Record<string, unknown>;

function isPlainObject(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) continue;
    out += char;
    if (out.length >= MAX_STRING_LENGTH) break;
  }
  return out;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return undefined;
  if (value === null) return null;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") return cleanString(value);

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (isPlainObject(value)) {
    const out: Obj = {};
    let count = 0;
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key) || !KEY_RE.test(key)) continue;
      if (count >= MAX_OBJECT_KEYS) break;
      const sanitized = sanitizeValue(value[key], depth + 1);
      if (sanitized !== undefined) {
        out[key] = sanitized;
        count += 1;
      }
    }
    return out;
  }

  return undefined;
}

export function sanitizeClientForm(raw: unknown): Obj | null {
  if (!isPlainObject(raw)) return null;
  try {
    if (new TextEncoder().encode(JSON.stringify(raw)).length > MAX_SOURCE_BYTES) return null;
  } catch {
    return null;
  }
  const sanitized = sanitizeValue(raw, 0);
  return isPlainObject(sanitized) ? sanitized : null;
}

const DECOR_KEYS = [
  "header",
  "hero",
  "about",
  "about_text",
  "main_service",
  "secondary_services",
  "why_choose_us",
  "gallery",
  "banner",
  "plans",
  "testimonials",
  "shop_invite",
  "faq",
  "map",
  "cta",
  "footer",
] as const;

const GRADIENT_BASES: Record<(typeof DECOR_KEYS)[number], string | null> = {
  header: "header_bg",
  hero: null,
  about: "about_bg",
  about_text: "about_text_bg",
  main_service: "main_service_bg",
  secondary_services: "secondary_services_bg",
  why_choose_us: "why_choose_us_bg",
  gallery: "gallery_bg",
  banner: "banner_bg",
  plans: "plans_bg",
  testimonials: "testimonials_bg",
  shop_invite: "shop_invite_bg",
  faq: "faq_bg",
  map: "map_bg",
  cta: "cta_bg",
  footer: "footer_bg",
};

const DIVIDER_SHAPES = new Set(["wave_soft", "wave_double", "curve", "slant", "zigzag"]);

const DEFAULT_PATTERN_GRID_COLOR = "#D6A354";
const DEFAULT_PATTERN_DOTS_COLOR = "#D6A354";
const DEFAULT_PATTERN_GRID_BG_COLOR = "#111111";
const DEFAULT_PATTERN_DOTS_BG_COLOR = "#1a1a1a";

function asObj(value: unknown): Obj | null {
  return isPlainObject(value) ? value : null;
}

function asArr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function txt(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const clean = txt(value);
    if (clean) return clean;
  }
  return "";
}

function uniqueTexts(values: unknown[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const clean = txt(value);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

function objText(obj: Obj | null, key: string): string {
  return obj ? txt(obj[key]) : "";
}

function sectionObj(sections: Obj, key: string): Obj {
  return asObj(sections[key]) ?? {};
}

function itemUrl(item: unknown): string {
  if (typeof item === "string") return item.trim();
  const obj = asObj(item);
  return obj ? txt(obj.url) : "";
}

function imageList(values: unknown[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const url = itemUrl(value);
    if (url && !out.includes(url)) out.push(url);
  }
  return out;
}

function customClassPattern(section: Obj): string {
  const raw = objText(section, "custom_class");
  if (!raw) return "";
  const tokens = new Set(raw.split(/\s+/).filter(Boolean));
  const grid = tokens.has("bg-cuadricula");
  const dots = tokens.has("bg-puntos");
  if (grid && dots) return "bg-cuadricula bg-puntos";
  if (grid) return "bg-cuadricula";
  if (dots) return "bg-puntos";
  return "";
}

function isSlugDark(color: string): boolean | null {
  const raw = color.trim().toLowerCase();
  const match = raw.match(/^#([0-9a-f]{3,8})$/i);
  if (match) {
    let hex = match[1];
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.split("").map((char) => char + char).join("");
    }
    if (hex.length !== 6 && hex.length !== 8) return null;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luminance < 0.45;
  }
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) {
    const r = Math.min(255, Number(rgb[1]));
    const g = Math.min(255, Number(rgb[2]));
    const b = Math.min(255, Number(rgb[3]));
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
  }
  return null;
}

function dividerChoice(dividers: Obj, key: string): string {
  const divider = asObj(dividers[key]);
  if (!divider || divider.enabled !== true) return "";
  const shape = txt(divider.shape);
  return DIVIDER_SHAPES.has(shape) ? shape : "";
}

function meaningfulProduct(item: unknown): boolean {
  const obj = asObj(item);
  if (!obj) return false;
  return Boolean(txt(obj.name) || txt(obj.description) || txt(obj.price) || txt(obj.image));
}

export function hasMeaningfulClientForm(form: Obj | null): form is Obj {
  if (!form || Object.keys(form).length === 0) return false;

  const scalarKeys = [
    "profession",
    "businessName",
    "location",
    "audience",
    "keywords",
    "valueProposition",
    "tone",
    "palette",
    "visualStyle",
    "patternGridColor",
    "patternDotsColor",
    "patternGridBgColor",
    "patternDotsBgColor",
    "mapInfo",
    "benefits",
    "testimonials",
    "whatsapp",
    "email",
    "address",
    "mapsUrl",
    "instagram",
    "facebook",
    "otherSocials",
  ];
  if (scalarKeys.some((key) => txt(form[key]) !== "")) return true;

  const headerDesign = txt(form.headerDesign);
  if (headerDesign && headerDesign !== "auto") return true;

  for (const key of ["services", "plans", "faqs"]) {
    if (asArr(form[key]).some((item) => {
      const obj = asObj(item);
      return obj ? Object.values(obj).some((value) => txt(value) !== "") : txt(item) !== "";
    })) return true;
  }

  const images = asObj(form.images);
  if (images && Object.values(images).some((value) => txt(value) !== "")) return true;

  const decor = asObj(form.decor);
  if (decor && Object.values(decor).some((value) => {
    const item = asObj(value);
    return item ? txt(item.pattern) !== "" || item.gradient === true : false;
  })) return true;

  const dividers = asObj(form.dividers);
  if (dividers && Object.values(dividers).some((value) => txt(value) !== "")) return true;

  const demo = asObj(form.demo);
  if (demo) {
    for (const key of ["brandingLogo", "brandingBackground", "bioAvatar", "bioBackground"]) {
      if (txt(demo[key]) !== "") return true;
    }
    if (asArr(demo.products).some(meaningfulProduct)) return true;
  }

  return false;
}

export function deriveClientForm(payload: unknown, options: { businessName?: string } = {}): Obj | null {
  const root = asObj(payload);
  if (!root) return null;

  const pages = asArr(root.landing_pages).filter(isPlainObject);
  const page = pages[0] ?? null;
  const sections = asObj(page?.sections) ?? {};
  const theme = asObj(page?.theme) ?? {};
  const branding = asObj(root.branding);
  const legal = asObj(root.legal_info);
  const bioProfiles = asArr(root.bio_profiles).filter(isPlainObject);
  const bioLinks = asArr(root.bio_links).filter(isPlainObject);
  const bioProfile = bioProfiles[0] ?? null;
  const shop = asObj(root.shop) ?? {};
  const products = asArr(shop.products).filter(isPlainObject);
  const servicesRows = asArr(root.services).filter(isPlainObject);
  const sourceBusinessName = txt(options.businessName);

  const hasSource = pages.length > 0
    || Boolean(branding)
    || Boolean(legal)
    || bioProfiles.length > 0
    || products.length > 0
    || servicesRows.length > 0
    || sourceBusinessName !== "";
  if (!hasSource) return null;

  const header = sectionObj(sections, "header");
  const hero = sectionObj(sections, "hero");
  const about = sectionObj(sections, "about");
  const aboutText = sectionObj(sections, "about_text");
  const mainService = sectionObj(sections, "main_service");
  const secondaryServices = sectionObj(sections, "secondary_services");
  const whyChooseUs = sectionObj(sections, "why_choose_us");
  const gallery = sectionObj(sections, "gallery");
  const banner = sectionObj(sections, "banner");
  const shopInvite = sectionObj(sections, "shop_invite");
  const testimonials = sectionObj(sections, "testimonials");
  const faq = sectionObj(sections, "faq");
  const cta = sectionObj(sections, "cta");
  const plans = sectionObj(sections, "plans");
  const map = sectionObj(sections, "map");
  const maintenance = sectionObj(sections, "maintenance");
  const footer = sectionObj(sections, "footer");
  const advanced = sectionObj(sections, "advanced");
  const dividersRaw = asObj(sections.dividers) ?? {};
  const seoMarketing = sectionObj(sections, "seo_marketing");
  const seoGeneral = asObj(seoMarketing.general) ?? {};
  const seoSchema = asObj(seoMarketing.schema) ?? {};

  const visibleRaw = asArr(page?.visible_sections).filter((item): item is string => typeof item === "string");
  const hasVisibleList = visibleRaw.length > 0;
  const visible = new Set(visibleRaw);

  const secondaryItems = asArr(secondaryServices.items).filter(isPlainObject);
  const whyItems = asArr(whyChooseUs.items).filter(isPlainObject);
  const galleryItems = asArr(gallery.images);
  const planItems = asArr(plans.items).filter(isPlainObject);
  const faqItems = asArr(faq.items).filter(isPlainObject);
  const testimonialItems = asArr(testimonials.items).filter(isPlainObject);

  const sectionFallback: Record<string, boolean> = {
    about: Boolean(firstText(about.description, about.title)),
    about_text: Boolean(firstText(aboutText.text, aboutText.title)),
    main_service: Boolean(firstText(mainService.title, mainService.description)),
    secondary_services: secondaryItems.length > 0,
    why_choose_us: whyItems.length > 0,
    gallery: galleryItems.some((item) => itemUrl(item) !== ""),
    banner: Boolean(firstText(banner.title, banner.subtitle, banner.description, banner.image_url)),
    shop_invite: Boolean(firstText(shopInvite.title, shopInvite.subtitle, shopInvite.description)),
    testimonials: testimonialItems.length > 0,
    faq: faqItems.length > 0,
    cta: Boolean(firstText(cta.title, cta.description)),
    plans: planItems.length > 0,
    map: Boolean(firstText(map.address, map.map_url)),
    maintenance: maintenance.enabled === true,
  };

  const sectionKeys = Object.keys(sectionFallback);
  const sectionState: Obj = {};
  for (const key of sectionKeys) {
    sectionState[key] = hasVisibleList ? visible.has(key) : sectionFallback[key];
  }

  const decor: Obj = {};
  for (const key of DECOR_KEYS) {
    const section = sectionObj(sections, key);
    let gradient = false;
    if (key === "hero") {
      gradient = hero.background_gradient_enabled === true;
    } else {
      const base = GRADIENT_BASES[key];
      gradient = Boolean(base) && theme[`${base}_gradient_enabled`] === "1";
    }
    decor[key] = { pattern: customClassPattern(section), gradient };
  }

  const services = secondaryItems.map((item) => ({
    name: txt(item.title),
    description: txt(item.description),
  })).filter((item) => item.name || item.description);

  if (services.length === 0) {
    for (const row of servicesRows) {
      const item = { name: txt(row.name), description: txt(row.description) };
      if (item.name || item.description) services.push(item);
    }
  }

  const benefits = whyItems.map((item) => {
    const title = txt(item.title);
    const text = txt(item.text);
    if (title && text) return `${title}: ${text}`;
    return firstText(title, text, item.subtitle);
  }).filter(Boolean).join("\n");

  const formPlans = planItems.map((item) => ({
    name: txt(item.name),
    detail: txt(item.detail),
    price: txt(item.total),
  })).filter((item) => item.name || item.detail || item.price);

  const faqs = faqItems.map((item) => ({
    question: txt(item.question),
    answer: txt(item.answer),
  })).filter((item) => item.question || item.answer);

  const testimonialLines = testimonialItems.map((item) => {
    const rating = typeof item.rating === "number" || typeof item.rating === "string"
      ? String(item.rating)
      : "";
    return [txt(item.name), txt(item.text), rating].filter(Boolean).join(" | ");
  }).filter(Boolean);

  const businessName = firstText(header.logo_title, footer.logo_title, sourceBusinessName);
  const hardcodedAddress = [legal?.address, legal?.city, legal?.province, legal?.country]
    .map(txt)
    .filter(Boolean)
    .join(", ");
  const address = firstText(footer.address, map.address, hardcodedAddress, bioProfile?.city);
  const location = firstText(bioProfile?.city, map.address, footer.address, legal?.city);
  const email = firstText(footer.email, legal?.contact_email, bioProfile?.email, seoSchema.business_email);
  const whatsapp = firstText(footer.whatsapp, bioProfile?.whatsapp, seoSchema.business_phone);
  const mapsUrl = firstText(map.map_url);
  const instagram = firstText(footer.instagram, bioProfile?.social_instagram);
  const facebook = firstText(footer.facebook, bioProfile?.social_facebook);
  const bioLinkLines = bioLinks.map((link) => {
    const title = txt(link.title);
    const url = txt(link.url);
    if (title && url) return `${title}: ${url}`;
    return firstText(url, title);
  });
  const otherSocials = uniqueTexts([
    footer.tiktok,
    footer.x,
    footer.linkedin,
    footer.youtube,
    bioProfile?.social_tiktok,
    bioProfile?.social_twitter,
    bioProfile?.social_linkedin,
    bioProfile?.social_youtube,
    bioProfile?.website,
    seoSchema.social_profiles,
    ...bioLinkLines,
  ]).join(", ");

  const heroBackground = firstText(hero.background_image, hero.image_url);
  const heroCover = firstText(hero.cover_image, hero.presentation_image_url);
  const heroVideo = txt(hero.video_url);
  const heroTemplate = txt(hero.hero_template);
  let headerDesign = ["centered", "image", "video"].includes(heroTemplate) ? heroTemplate : "auto";
  if (headerDesign === "auto" && pages.length > 0) {
    if (heroVideo) headerDesign = "video";
    else if (heroCover) headerDesign = "image";
    else headerDesign = "centered";
  }

  const palette = uniqueTexts([
    theme.primary_color,
    theme.secondary_color,
    theme.bg_color,
    theme.text_color,
  ]).join(", ");
  const bgColor = firstText(theme.bg_color, hero.background_color);
  const bgDark = bgColor ? isSlugDark(bgColor) : null;
  const visualStyle = bgDark === null ? "" : bgDark ? "oscuro" : "claro";
  const headingFont = txt(theme.font_heading).toLowerCase();
  let tone = "";
  if (["playfair display", "cormorant garamond", "libre baskerville", "dm serif display", "fraunces"].includes(headingFont)) {
    tone = "elegante";
  } else if (["inter", "geist", "manrope", "plus jakarta sans", "instrument sans"].includes(headingFont)) {
    tone = "moderno";
  } else if (headingFont.includes("dancing")) {
    tone = "cálido";
  }

  const galleryUrls = imageList(galleryItems).slice(0, 6);
  const serviceImageUrls = uniqueTexts(secondaryItems.map((item) => item.image_url)).slice(0, 6);
  const planImageUrls = uniqueTexts(planItems.map((item) => item.image_url)).slice(0, 3);

  const sortedProducts = [...products].sort((a, b) => {
    const rank = (item: Obj) => {
      const key = txt(item.demo_key);
      if (key === "demo-1") return 0;
      if (key === "demo-2") return 1;
      if (key === "demo-3") return 2;
      return 3;
    };
    return rank(a) - rank(b);
  });
  const activeProducts = sortedProducts.filter((item) => item.deleted_at === null || item.deleted_at === undefined);
  const productPool = activeProducts.length > 0 ? activeProducts : sortedProducts;
  const demoProducts = Array.from({ length: 3 }, (_, index) => {
    const product = productPool[index];
    if (!product) {
      return { name: "", description: "", price: "", image: "", images: ["", "", "", ""] };
    }
    const price = typeof product.price === "number" ? String(product.price) : txt(product.price);
    const images = asArr(product.images).map(txt);
    return {
      name: txt(product.name),
      description: txt(product.description),
      price,
      image: txt(product.image),
      images: Array.from({ length: 4 }, (_, imageIndex) => images[imageIndex] || ""),
    };
  });

  const result: Obj = {
    profession: firstText(seoSchema.business_type),
    businessName,
    location,
    audience: "",
    keywords: txt(seoGeneral.keywords),
    valueProposition: firstText(hero.subtitle, hero.description, about.description),
    tone,
    palette,
    visualStyle,
    patternGridColor: firstText(advanced.pattern_grid_color, DEFAULT_PATTERN_GRID_COLOR),
    patternDotsColor: firstText(advanced.pattern_dots_color, DEFAULT_PATTERN_DOTS_COLOR),
    patternGridBgColor: firstText(advanced.pattern_grid_bg_color, DEFAULT_PATTERN_GRID_BG_COLOR),
    patternDotsBgColor: firstText(advanced.pattern_dots_bg_color, DEFAULT_PATTERN_DOTS_BG_COLOR),
    headerDesign,
    decor,
    dividers: {
      heroAbout: dividerChoice(dividersRaw, "hero_about"),
      ctaFooter: dividerChoice(dividersRaw, "cta_footer"),
    },
    images: {
      logo: firstText(page?.logo_url, header.logo_image_url, hero.logo_url, branding?.logo_url),
      heroBackground,
      heroCover,
      about: txt(about.image_url),
      aboutTextBackground: txt(aboutText.background_image),
      mainService: txt(mainService.image_url),
      services: serviceImageUrls.join("\n"),
      gallery: galleryUrls.join("\n"),
      cta: txt(cta.image_url),
      bannerBackground: txt(banner.image_url),
      shopInviteBackground: txt(shopInvite.image_url),
      plans: planImageUrls.join("\n"),
      video: heroVideo,
    },
    sections: sectionState,
    mapInfo: firstText(map.address, map.map_url),
    services,
    benefits,
    plans: formPlans,
    faqs,
    testimonials: testimonialLines.join("\n"),
    whatsapp,
    email,
    address,
    mapsUrl,
    instagram,
    facebook,
    otherSocials,
    demo: {
      brandingLogo: txt(branding?.logo_url),
      brandingBackground: txt(branding?.background_image_url),
      bioAvatar: txt(bioProfile?.avatar_url),
      bioBackground: firstText(bioProfile?.bg_image_url, bioProfile?.background_image_url),
      products: demoProducts,
    },
  };

  return sanitizeClientForm(result);
}
