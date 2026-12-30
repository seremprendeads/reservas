import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateToken,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
  jsonAccessDenied,
  checkBioAccess,
  checkRateLimit,
  corsHeaders,
} from "../_shared/auth.ts";
import { normalizarBranding, cleanText, safeColor, safeImageUrl } from "../_shared/branding.ts";
import { sanitizeLandingContent } from "../_shared/landing-security.ts";
import { normalizarCodigo, redondear } from "../_shared/promo.ts";

// ============================================================================
// admin-restore-backup
//
// Restaura el setup de un negocio a partir de un backup generado por
// admin-backup. El business_id sale siempre del JWT verificado, nunca del body.
// Se usa checkBioAccess para que funcione en cualquier plan activo (igual que
// admin-backup); el limite de productos se sigue validando en la RPC.
//
// Solo restaura datos de configuracion/diseno: branding, datos legales,
// servicios, disponibilidad, settings, Bio, sitio web, catalogo de tienda y
// promociones. No toca reservas, pedidos, clientes, usuarios ni credenciales.
// ============================================================================

type JsonObject = Record<string, unknown>;

class BackupError extends Error {}

const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const RESTORE_RATE_LIMIT = 5;
const RESTORE_RATE_WINDOW_MS = 10 * 60 * 1000;
const ALLOWED_BG_POSITIONS = new Set([
  "0% 0%", "50% 0%", "100% 0%",
  "0% 50%", "50% 50%", "100% 50%",
  "0% 100%", "50% 100%", "100% 100%",
]);

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new BackupError(message);
}

function text(value: unknown, max: number, fallback = ""): string {
  const clean = cleanText(value, max);
  return clean || fallback;
}

function nullableText(value: unknown, max: number): string | null {
  if (value === null || value === undefined || value === "") return null;
  const clean = text(value, max);
  return clean || null;
}

function nullableColor(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  return safeColor(value, "") || null;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function num(value: unknown, fallback: number, min = 0, max = 1_000_000_000): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function int(value: unknown, fallback: number, min = -1_000_000, max = 1_000_000): number {
  return Math.round(num(value, fallback, min, max));
}

function nullableInt(value: unknown, min = 0, max = 1_000_000): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.min(max, Math.max(min, n)));
}

function arr(value: unknown, label: string): unknown[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(`El backup no tiene una sección válida: ${label}.`);
  return value;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function timeValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] ?? 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127 || value[i] === "\\") return true;
  }
  return false;
}

function safeLinkUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > 2048) return null;
  if (hasUnsafeUrlChars(raw)) return null;
  if (/^(?:javascript|data|vbscript|file|blob|about):/i.test(raw)) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString();
  } catch {
    // URL invalida
  }
  return null;
}

function sanitizeBranding(raw: unknown): JsonObject | null {
  if (!isObject(raw)) return null;
  const result = normalizarBranding(raw);
  if (!result.ok) fail(`La apariencia (branding) del backup no es válida: ${result.error}`);
  return result.value as unknown as JsonObject;
}

function sanitizeLegalInfo(raw: unknown): JsonObject | null {
  if (!isObject(raw)) return null;
  const email = nullableText(raw.contact_email, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("El email de contacto de los datos legales del backup no es válido.");
  }
  return {
    legal_name: nullableText(raw.legal_name, 150),
    tax_id: nullableText(raw.tax_id, 30),
    address: nullableText(raw.address, 200),
    city: nullableText(raw.city, 100),
    province: nullableText(raw.province, 100),
    country: nullableText(raw.country, 60),
    contact_email: email ? email.toLowerCase() : null,
    phone: nullableText(raw.phone, 40),
  };
}

function sanitizePack(raw: unknown): JsonObject | null {
  if (!isObject(raw)) return null;
  const features = (Array.isArray(raw.features) ? raw.features : [])
    .filter(isObject)
    .slice(0, 30)
    .map((feature) => ({
      icon: text(feature.icon, 60, "CheckCircle"),
      text: text(feature.text, 200),
      price: text(feature.price, 60),
    }))
    .filter((feature) => feature.text !== "");
  if (features.length === 0) return null;

  const result: JsonObject = { features };
  if (typeof raw.bg_color === "string" && raw.bg_color.trim() !== "") {
    result.bg_color = safeColor(raw.bg_color, "#fff5fa");
  }
  if (typeof raw.text_color === "string" && raw.text_color.trim() !== "") {
    result.text_color = safeColor(raw.text_color, "#545454");
  }
  return result;
}

function sanitizeServices(raw: unknown): JsonObject[] {
  return arr(raw, "services").map((item, index) => {
    if (!isObject(item)) fail("El backup contiene un servicio inválido.");
    const name = text(item.name, 200);
    if (!name) fail("El backup contiene un servicio sin nombre.");
    return {
      name,
      description: text(item.description, 2000),
      price: redondear(num(item.price, 0, 0)),
      currency: text(item.currency, 10, "ARS"),
      duration_minutes: int(item.duration_minutes, 60, 0, 1440),
      image_url: safeImageUrl(item.image_url) || null,
      is_active: bool(item.is_active, true),
      sort_order: int(item.sort_order, index),
      landing_plan_index: nullableInt(item.landing_plan_index, 0, 100000),
      pack: sanitizePack(item.pack),
    };
  });
}

function sanitizeAvailability(raw: unknown): JsonObject[] {
  return arr(raw, "availability_settings").map((item) => {
    if (!isObject(item)) fail("El backup contiene una configuración de disponibilidad inválida.");
    const day = Number(item.day_of_week);
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      fail("El backup contiene un día de disponibilidad inválido.");
    }
    const start = timeValue(item.start_time);
    const end = timeValue(item.end_time);
    if (!start || !end) fail("El backup contiene un horario de disponibilidad inválido.");
    return {
      day_of_week: day,
      start_time: start,
      end_time: end,
      slot_duration_minutes: int(item.slot_duration_minutes, 60, 5, 600),
      is_active: bool(item.is_active, true),
    };
  });
}

function sanitizeSettings(raw: unknown): JsonObject[] {
  return arr(raw, "settings").map((item) => {
    if (!isObject(item)) fail("El backup contiene una configuración de reservas inválida.");
    return {
      price: redondear(num(item.price, 0, 0)),
      currency: text(item.currency, 10, "ARS"),
      slot_duration_minutes: int(item.slot_duration_minutes, 60, 5, 600),
    };
  });
}

const BIO_TEXT_SLOTS = ["title", "description", "text", "links"] as const;
const BIO_FONT_FAMILIES = new Set([
  "Inter, system-ui, sans-serif",
  "Newsreader, Georgia, serif",
  "Geist, system-ui, sans-serif",
  "'JetBrains Mono', monospace",
  "Fraunces, Georgia, serif",
  "'Playfair Display', Georgia, serif",
  "'Cormorant Garamond', Georgia, serif",
  "'Libre Baskerville', Georgia, serif",
  "'DM Serif Display', Georgia, serif",
  "Manrope, system-ui, sans-serif",
  "'Plus Jakarta Sans', system-ui, sans-serif",
  "'Instrument Sans', system-ui, sans-serif",
  "Poppins, system-ui, sans-serif",
  "Outfit, system-ui, sans-serif",
  "'Dancing Script', cursive",
]);

function sanitizeBioTextStyles(raw: unknown): JsonObject {
  if (!isObject(raw)) return {};
  const result: JsonObject = {};
  for (const slot of BIO_TEXT_SLOTS) {
    const style = raw[slot];
    if (!isObject(style)) continue;
    const clean: JsonObject = {};
    if (typeof style.fontFamily === "string" && BIO_FONT_FAMILIES.has(style.fontFamily)) {
      clean.fontFamily = style.fontFamily;
    }
    if (typeof style.fontSize === "number" && Number.isFinite(style.fontSize)) {
      clean.fontSize = Math.min(96, Math.max(8, Math.round(style.fontSize)));
    }
    if (typeof style.fontWeight === "string" && /^(?:normal|bold|[1-9]00)$/.test(style.fontWeight)) {
      clean.fontWeight = style.fontWeight;
    }
    if (style.italic === true) clean.italic = true;
    if (Object.keys(clean).length > 0) result[slot] = clean;
  }
  return result;
}

function safeEmail(value: unknown): string | null {
  const email = nullableText(value, 254);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email.toLowerCase();
}

function sanitizeBioProfiles(raw: unknown): JsonObject[] {
  return arr(raw, "bio.profiles").map((item) => {
    if (!isObject(item)) fail("El backup contiene un perfil de Bio inválido.");
    return {
      source_id: typeof item.id === "string" ? item.id : "",
      name: text(item.name, 200),
      description: text(item.description, 2000),
      avatar_url: safeImageUrl(item.avatar_url) || null,
      city: nullableText(item.city, 120),
      whatsapp: nullableText(item.whatsapp, 60),
      email: safeEmail(item.email),
      website: safeLinkUrl(item.website),
      social_instagram: safeLinkUrl(item.social_instagram),
      social_tiktok: safeLinkUrl(item.social_tiktok),
      social_facebook: safeLinkUrl(item.social_facebook),
      social_youtube: safeLinkUrl(item.social_youtube),
      social_twitter: safeLinkUrl(item.social_twitter),
      social_linkedin: safeLinkUrl(item.social_linkedin),
      social_icon_color: nullableColor(item.social_icon_color),
      primary_color: safeColor(item.primary_color, "#059669"),
      title_color: nullableColor(item.title_color),
      description_color: nullableColor(item.description_color),
      text_styles: sanitizeBioTextStyles(item.text_styles),
      bg_type: ["solid", "gradient", "image"].includes(String(item.bg_type)) ? item.bg_type : "solid",
      bg_solid_color: safeColor(item.bg_solid_color, "#ffffff"),
      bg_gradient_from: safeColor(item.bg_gradient_from, "#f0fdf4"),
      bg_gradient_to: safeColor(item.bg_gradient_to, "#dcfce7"),
      bg_image_url: safeImageUrl(item.bg_image_url) || null,
      bg_position: ALLOWED_BG_POSITIONS.has(String(item.bg_position)) ? item.bg_position : "50% 50%",
      bg_opacity: int(item.bg_opacity, 0, 0, 100),
      bg_overlay_color: safeColor(item.bg_overlay_color, "#000000"),
      button_style: ["rounded", "pill", "square"].includes(String(item.button_style)) ? item.button_style : "rounded",
      button_shadow: bool(item.button_shadow, true),
      is_active: bool(item.is_active, true),
    };
  });
}

function sanitizeBioLinks(raw: unknown): JsonObject[] {
  return arr(raw, "bio.links").map((item) => {
    if (!isObject(item)) fail("El backup contiene un enlace de Bio inválido.");
    const url = safeLinkUrl(item.url);
    return {
      source_profile_id: typeof item.profile_id === "string" ? item.profile_id : "",
      title: text(item.title, 200),
      url: url || "",
      icon: text(item.icon, 100, "link"),
      color: nullableColor(item.color),
      is_active: bool(item.is_active, true),
      sort_order: int(item.sort_order, 0),
    };
  }).filter((link) => link.url !== "" && link.source_profile_id !== "");
}

function sanitizeLandingPages(raw: unknown, sourceBusinessSlug: string): JsonObject[] {
  const rows = arr(raw, "landing_pages");
  const ordered = [...rows].sort((a, b) => {
    const aPrimary = isObject(a) && a.slug === sourceBusinessSlug ? 0 : 1;
    const bPrimary = isObject(b) && b.slug === sourceBusinessSlug ? 0 : 1;
    return aPrimary - bPrimary;
  });

  return ordered.map((item) => {
    if (!isObject(item)) fail("El backup contiene un sitio web inválido.");
    const content = sanitizeLandingContent({
      sections: item.sections,
      theme: item.theme,
      template: item.template,
      visible_sections: item.visible_sections,
      logo_url: item.logo_url,
    });
    if (!content.ok) fail(`El sitio web del backup no es válido: ${content.error}`);

    const seoRaw = isObject(item.seo) ? item.seo : {};
    return {
      template: content.value.template,
      sections: content.value.sections,
      theme: content.value.theme,
      visible_sections: content.value.visible_sections,
      logo_url: content.value.logo_url,
      status: item.status === "draft" ? "draft" : "published",
      seo: {
        title: text(seoRaw.title, 200),
        description: text(seoRaw.description, 500),
        og_image: safeImageUrl(seoRaw.og_image) || null,
      },
    };
  });
}

function sanitizeShop(raw: unknown): { categories: JsonObject[]; products: JsonObject[] } {
  const shop = isObject(raw) ? raw : {};

  const categories = arr(shop.categories, "shop.categories").map((item) => {
    if (!isObject(item)) fail("El backup contiene una categoría de tienda inválida.");
    const name = text(item.name, 200);
    if (!name) fail("El backup contiene una categoría de tienda sin nombre.");
    return {
      source_id: typeof item.id === "string" ? item.id : "",
      name,
      description: nullableText(item.description, 500),
      sort_order: int(item.sort_order, 0),
    };
  });

  const products = arr(shop.products, "shop.products").map((item, index) => {
    if (!isObject(item)) fail("El backup contiene un producto inválido.");
    const name = text(item.name, 300);
    if (!name) fail("El backup contiene un producto sin nombre.");

    const images = Array.isArray(item.images)
      ? item.images.map((img) => safeImageUrl(img)).filter((img) => img !== "").slice(0, 20)
      : [];

    return {
      source_category_id: typeof item.category_id === "string" ? item.category_id : "",
      name,
      description: text(item.description, 2000),
      price: redondear(num(item.price, 0, 0)),
      currency: text(item.currency, 10, "ARS"),
      stock: int(item.stock, 0, -1_000_000, 1_000_000),
      sku: nullableText(item.sku, 100),
      image: safeImageUrl(item.image) || null,
      images,
      featured: bool(item.featured, false),
      is_active: bool(item.is_active, true),
      sort_order: int(item.sort_order, index),
      sizes: Array.isArray(item.sizes)
        ? item.sizes
          .filter((size): size is string => typeof size === "string")
          .map((size) => cleanText(size, 40))
          .filter((size) => size !== "")
          .slice(0, 50)
        : [],
      deleted_at: isoOrNull(item.deleted_at),
      demo_key: ["demo-1", "demo-2", "demo-3"].includes(String(item.demo_key)) ? item.demo_key : null,
    };
  });

  return { categories, products };
}

function sanitizePromotions(raw: unknown): JsonObject[] {
  const seenCodes = new Set<string>();
  let bioTaken = false;
  let popupTaken = false;

  return arr(raw, "promotions").map((item) => {
    if (!isObject(item)) fail("El backup contiene una promoción inválida.");

    const name = text(item.name, 80);
    if (!name) fail("El backup contiene una promoción sin nombre.");
    const code = normalizarCodigo(item.code);
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
      fail("El backup contiene un código de promoción inválido.");
    }
    if (seenCodes.has(code)) fail("El backup tiene códigos de promoción repetidos.");
    seenCodes.add(code);

    const discountType = String(item.discount_type ?? "");
    if (!["percent", "fixed", "free"].includes(discountType)) {
      fail("El backup contiene un tipo de descuento inválido.");
    }
    const discountValue = discountType === "free" ? 0 : redondear(num(item.discount_value, 0, 0));
    if (discountType === "percent" && (discountValue < 1 || discountValue > 100)) {
      fail("El backup contiene un porcentaje de descuento inválido.");
    }
    if (discountType === "fixed" && discountValue <= 0) {
      fail("El backup contiene un monto de descuento inválido.");
    }

    const appliesTo = String(item.applies_to ?? "both");
    if (!["shop", "reservas", "both"].includes(appliesTo)) {
      fail("El backup contiene un alcance de promoción inválido.");
    }

    const imageUrl = safeImageUrl(item.image_url) || null;
    const startsAt = isoOrNull(item.starts_at);
    const endsAt = isoOrNull(item.ends_at);
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      fail("El backup contiene una promoción con fechas inválidas.");
    }

    const showInBio = bool(item.show_in_bio, false) && imageUrl !== null && !bioTaken;
    if (showInBio) bioTaken = true;
    const showInPopup = bool(item.show_in_popup, false) && imageUrl !== null && !popupTaken;
    if (showInPopup) popupTaken = true;

    return {
      name,
      code,
      description: nullableText(item.description, 300),
      image_url: imageUrl,
      discount_type: discountType,
      discount_value: discountValue,
      applies_to: appliesTo,
      min_amount: redondear(num(item.min_amount, 0, 0)),
      max_uses: nullableInt(item.max_uses, 1, 1_000_000),
      starts_at: startsAt,
      ends_at: endsAt,
      is_active: bool(item.is_active, true),
      show_in_bio: showInBio,
      show_in_popup: showInPopup,
      bio_label: nullableText(item.bio_label, 60),
    };
  });
}

function mapRpcError(message: string): { status: number; error: string } {
  if (message.includes("overwrite_confirmation_required")) {
    return { status: 400, error: "Tenés que confirmar que querés reemplazar la configuración actual." };
  }
  if (message.includes("product_limit_exceeded")) {
    const limit = message.split("product_limit_exceeded:")[1]?.match(/^\d+/)?.[0] ?? "";
    return {
      status: 400,
      error: `El backup tiene más productos activos de los que permite tu plan${limit ? ` (máximo ${limit})` : ""}.`,
    };
  }
  if (message.includes("landing_slug_taken")) {
    return {
      status: 409,
      error: "Ya existe otro sitio web usando el enlace de este negocio. No se puede restaurar el sitio.",
    };
  }
  if (message.includes("promotion_code_duplicate")) {
    return { status: 400, error: "El backup tiene códigos de promoción repetidos." };
  }
  if (message.includes("restore_invalid:")) {
    const detail = message.split("restore_invalid:")[1]?.trim();
    return {
      status: 400,
      error: detail ? `El backup no es válido: ${detail}.` : "El backup no es válido.",
    };
  }
  if (message.includes("restore_slug_exhausted")) {
    return { status: 409, error: "No se pudo generar un enlace disponible para la Bio o el sitio web." };
  }
  if (message.includes("admin_invalid")) {
    return { status: 403, error: "No autorizado" };
  }
  return { status: 500, error: "No se pudo restaurar el backup. Intentá nuevamente." };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ("error" in auth) return jsonUnauthorized();

    const access = await checkBioAccess(auth.businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const rate = checkRateLimit(
      `restore:${auth.businessId}`,
      RESTORE_RATE_LIMIT,
      RESTORE_RATE_WINDOW_MS,
    );
    if (!rate.allowed) {
      return jsonError("Demasiadas restauraciones seguidas. Esperá unos minutos.", 429);
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > MAX_BACKUP_BYTES) {
      return jsonError("El archivo de backup es demasiado grande (máximo 10 MB).", 413);
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonError("El archivo no es un JSON válido.", 400);
    }

    if (!isObject(body)) return jsonError("Datos inválidos.", 400);
    if (body.confirm_overwrite !== true) {
      return jsonError("Tenés que confirmar que querés reemplazar la configuración actual.", 400);
    }

    const backup = body.backup;
    if (
      !isObject(backup)
      || backup.format !== "bioweblink-backup"
      || backup.format_version !== 1
      || !isObject(backup.data)
    ) {
      return jsonError("El archivo no es un backup válido de BiowebLink.", 400);
    }

    const data = backup.data;
    const sourceBusiness = isObject(data.business) ? data.business : {};

    const payload: JsonObject = {
      services: sanitizeServices(data.services),
      availability_settings: sanitizeAvailability(data.availability_settings),
      settings: sanitizeSettings(data.settings),
      bio_profiles: sanitizeBioProfiles(isObject(data.bio) ? data.bio.profiles : undefined),
      bio_links: sanitizeBioLinks(isObject(data.bio) ? data.bio.links : undefined),
      landing_pages: sanitizeLandingPages(
        data.landing_pages,
        typeof sourceBusiness.slug === "string" ? sourceBusiness.slug : "",
      ),
      shop: sanitizeShop(data.shop),
      promotions: sanitizePromotions(data.promotions),
    };

    const branding = sanitizeBranding(data.branding);
    if (branding) payload.branding = branding;

    const legalInfo = sanitizeLegalInfo(data.legal_info);
    if (legalInfo) payload.legal_info = legalInfo;

    const business: JsonObject = {};
    if (isObject(data.business)) {
      const timezone = nullableText(data.business.timezone, 100);
      const currency = nullableText(data.business.currency, 10);
      const language = nullableText(data.business.language, 10);
      if (timezone) business.timezone = timezone;
      if (currency) business.currency = currency;
      if (language) business.language = language;
    }
    if (Object.keys(business).length > 0) payload.business = business;

    const supabase = createServiceClient();
    const { data: rpcResult, error: rpcError } = await supabase.rpc("restore_business_backup", {
      p_business_id: auth.businessId,
      p_admin_email: auth.admin.email,
      p_payload: payload,
      p_confirm_overwrite: true,
    });

    if (rpcError) {
      console.error("admin-restore-backup RPC error:", rpcError);
      const mapped = mapRpcError(rpcError.message ?? "");
      return jsonError(mapped.error, mapped.status);
    }

    return jsonSuccess({
      success: true,
      restored: isObject(rpcResult) ? rpcResult.restored : {},
    });
  } catch (err) {
    if (err instanceof BackupError) {
      return jsonError(err.message, 400);
    }
    console.error("admin-restore-backup error:", err);
    return jsonError("Error interno");
  }
});
