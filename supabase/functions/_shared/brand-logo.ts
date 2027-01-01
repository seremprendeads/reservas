import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { safeImageUrl } from "./branding.ts";

type Obj = Record<string, unknown>;

const DEFAULT_BRANDING = {
  title: "Reserva tu Turno",
  subtitle: "Implementación digital para servicios",
  primary_color: "#059669",
  background_color: "#111827",
  card_bg_color: "#1f2937",
  text_color: "#ffffff",
  muted_color: "#e6e6e6",
  caption_color: "#e6e6e6",
} as const;

export type NormalizedLogoResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

export function normalizeBrandLogoUrl(value: unknown): NormalizedLogoResult {
  if (value === undefined || value === null) return { ok: true, url: "" };
  if (typeof value !== "string") return { ok: false, error: "URL de logo inválida" };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, url: "" };
  const url = safeImageUrl(trimmed);
  if (!url) return { ok: false, error: "URL de logo inválida" };
  return { ok: true, url };
}

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanLogo(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function updateLandingSections(raw: unknown, logoUrl: string, oldLogos: Set<string>): unknown {
  if (!isObj(raw)) return raw;
  const next: Obj = { ...raw };

  if (isObj(next.header)) {
    const header: Obj = { ...next.header };
    header.logo_image_url = logoUrl || null;
    next.header = header;
  }

  if (isObj(next.hero)) {
    const hero: Obj = { ...next.hero };
    const current = cleanLogo(hero.logo_url);
    if (current) {
      if (logoUrl) hero.logo_url = logoUrl;
      else if (oldLogos.has(current)) hero.logo_url = null;
    }
    next.hero = hero;
  }

  return next;
}

export async function syncBrandLogo(
  supabase: SupabaseClient,
  businessId: string,
  logoUrl: string,
  previousLogo = "",
): Promise<void> {
  const now = new Date().toISOString();

  const [businessRes, brandingRes, landingRes] = await Promise.all([
    supabase
      .from("businesses")
      .select("logo_url")
      .eq("id", businessId)
      .maybeSingle(),
    supabase
      .from("branding")
      .select("logo_url")
      .eq("business_id", businessId)
      .maybeSingle(),
    supabase
      .from("landing_pages")
      .select("id, logo_url, sections")
      .eq("business_id", businessId),
  ]);

  if (businessRes.error) throw businessRes.error;
  if (brandingRes.error) throw brandingRes.error;
  if (landingRes.error) throw landingRes.error;

  const oldLogos = new Set<string>();
  for (const value of [
    previousLogo,
    businessRes.data?.logo_url,
    brandingRes.data?.logo_url,
    ...((landingRes.data || []).map((row: { logo_url: unknown }) => row.logo_url)),
  ]) {
    const clean = cleanLogo(value);
    if (clean) oldLogos.add(clean);
  }

  const { error: businessError } = await supabase
    .from("businesses")
    .update({ logo_url: logoUrl || null, updated_at: now })
    .eq("id", businessId);
  if (businessError) throw businessError;

  if (brandingRes.data) {
    const { error: brandingError } = await supabase
      .from("branding")
      .update({ logo_url: logoUrl, updated_at: now })
      .eq("business_id", businessId);
    if (brandingError) throw brandingError;
  } else {
    const { error: brandingError } = await supabase
      .from("branding")
      .insert({
        business_id: businessId,
        logo_url: logoUrl,
        ...DEFAULT_BRANDING,
        updated_at: now,
      });
    if (brandingError) throw brandingError;
  }

  const landings = (landingRes.data || []) as Array<{
    id: string;
    sections: unknown;
  }>;
  for (const landing of landings) {
    const payload: Obj = {
      logo_url: logoUrl || null,
      updated_at: now,
    };
    if (isObj(landing.sections)) {
      payload.sections = updateLandingSections(landing.sections, logoUrl, oldLogos);
    }
    const { error: landingError } = await supabase
      .from("landing_pages")
      .update(payload)
      .eq("id", landing.id)
      .eq("business_id", businessId);
    if (landingError) throw landingError;
  }

  const { error: bioError } = await supabase
    .from("bio_profiles")
    .update({ avatar_url: logoUrl || null, updated_at: now })
    .eq("business_id", businessId);
  if (bioError) throw bioError;
}
