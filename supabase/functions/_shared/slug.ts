export const PLATFORM_SLUG = "bioweblink";

export const RESERVED_SLUGS = new Set([
  PLATFORM_SLUG,
  "admin",
  "master-admin",
  "create-business",
  "bookingclient-administracion-bio",
  "reservas",
  "tienda",
  "bio",
  "landing",
  "privacidad",
  "cookies",
  "condiciones",
  "invite",
  "api",
  "assets",
  "static",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "www",
  "app",
  "login",
  "register",
  "dashboard",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

export type SlugValidation =
  | { ok: true; slug: string }
  | { ok: false; status: 409; error: string };

export function resolveLandingSlug(canonicalSlug: string): SlugValidation {
  const canonical = canonicalSlug.trim();

  if (!canonical) {
    return { ok: false, status: 409, error: "El negocio no tiene un slug válido" };
  }

  if (isReservedSlug(canonical) && canonical !== PLATFORM_SLUG) {
    return { ok: false, status: 409, error: "Ese slug está reservado. Elegí otro." };
  }

  return { ok: true, slug: canonical };
}

export function resolveBusinessSlug(currentSlug: string, nextSlug: string): SlugValidation {
  if (isReservedSlug(nextSlug) && nextSlug !== currentSlug) {
    return { ok: false, status: 409, error: "Ese slug está reservado. Elegí otro." };
  }

  return { ok: true, slug: nextSlug };
}
