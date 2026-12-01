import { isReservedSlug } from "./slug.ts";

export const BIO_PROFILE_ALLOWED_FIELDS = [
  "slug",
  "name",
  "description",
  "avatar_url",
  "city",
  "whatsapp",
  "email",
  "website",
  "social_instagram",
  "social_tiktok",
  "social_facebook",
  "social_youtube",
  "social_twitter",
  "social_linkedin",
  "social_icon_color",
  "primary_color",
  "title_color",
  "description_color",
  "text_styles",
  "bg_type",
  "bg_solid_color",
  "bg_gradient_from",
  "bg_gradient_to",
  "bg_image_url",
  "bg_position",
  "bg_opacity",
  "bg_overlay_color",
  "button_style",
  "button_shadow",
] as const;

export function pickAllowedBioProfileFields(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};

  const source = input as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const key of BIO_PROFILE_ALLOWED_FIELDS) {
    if (key in source) safe[key] = source[key];
  }
  return safe;
}

export function normalizeBioSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const slug = value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || null;
}

export type BioSlugValidation =
  | { ok: true; slug: string }
  | { ok: false; status: 400 | 409; error: string };

export function resolveBioSlug(value: unknown): BioSlugValidation {
  const slug = normalizeBioSlug(value);
  if (!slug) {
    return {
      ok: false,
      status: 400,
      error: "El slug es obligatorio y debe ser válido.",
    };
  }

  if (isReservedSlug(slug)) {
    return {
      ok: false,
      status: 409,
      error: "Ese slug está reservado. Elegí otro.",
    };
  }

  return { ok: true, slug };
}
