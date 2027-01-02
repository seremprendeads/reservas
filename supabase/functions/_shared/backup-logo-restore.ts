import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { normalizeBrandLogoUrl, syncBrandLogo } from "./brand-logo.ts";
import { isObject, type JsonObject } from "./restore-backup.ts";

const ALLOWED_STORAGE_BUCKETS = new Set(["avatars", "branding", "shop-images"]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

interface StorageLocation {
  bucket: string;
  path: string;
}

export interface RestoredLogoResult {
  logoUrl: string;
  uploaded: boolean;
  warning?: string;
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function landingLogoValues(value: unknown): unknown[] {
  if (!isObject(value)) return [];
  const sections = isObject(value.sections) ? value.sections : null;
  const header = sections && isObject(sections.header) ? sections.header : null;
  const hero = sections && isObject(sections.hero) ? sections.hero : null;
  return [value.logo_url, header?.logo_image_url, hero?.logo_url];
}

export function collectBackupLogoCandidates(
  payload: JsonObject,
  backup: unknown,
): unknown[] {
  const candidates: unknown[] = [];

  if (isObject(payload.branding)) {
    candidates.push(payload.branding.logo_url);
  }
  if (Array.isArray(payload.bio_profiles)) {
    for (const profile of payload.bio_profiles) {
      if (isObject(profile)) candidates.push(profile.avatar_url);
    }
  }
  if (Array.isArray(payload.landing_pages)) {
    for (const landing of payload.landing_pages) {
      candidates.push(...landingLogoValues(landing));
    }
  }

  const data = isObject(backup) && isObject(backup.data) ? backup.data : null;
  if (data && isObject(data.business)) candidates.push(data.business.logo_url);
  if (data && isObject(data.team) && Array.isArray(data.team.admins)) {
    for (const admin of data.team.admins) {
      if (isObject(admin)) candidates.push(admin.avatar_url);
    }
  }

  return candidates;
}

function validStoragePath(path: string): boolean {
  if (!path || path.length > 1024 || path.startsWith("/") || path.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(path)) return false;
  return path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

export function parseBackupStorageUrl(rawUrl: string, supabaseUrl: string): StorageLocation | null {
  const base = supabaseUrl.replace(/\/+$/, "");
  const prefix = `${base}/storage/v1/object/public/`;
  const clean = rawUrl.split(/[?#]/, 1)[0] || "";
  if (!base || !clean.startsWith(prefix)) return null;

  const rest = clean.slice(prefix.length);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;

  const bucket = rest.slice(0, slash);
  if (!ALLOWED_STORAGE_BUCKETS.has(bucket)) return null;

  let path = rest.slice(slash + 1);
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (!validStoragePath(path)) return null;

  return { bucket, path };
}

function pickLogoUrl(
  candidates: unknown[],
  supabaseUrl: string,
  sourceBusinessId: string,
): string {
  let fallback = "";

  for (const candidate of candidates) {
    const normalized = normalizeBrandLogoUrl(candidate);
    if (!normalized.ok || !normalized.url) continue;
    if (!fallback) fallback = normalized.url;

    const location = parseBackupStorageUrl(normalized.url, supabaseUrl);
    if (
      location &&
      sourceBusinessId &&
      location.path.startsWith(`${sourceBusinessId}/`)
    ) {
      return normalized.url;
    }
  }

  return fallback;
}

function targetStoragePath(
  sourceBusinessId: string,
  targetBusinessId: string,
  sourcePath: string,
): string | null {
  const prefix = `${sourceBusinessId}/`;
  if (!sourcePath.startsWith(prefix)) return null;
  const suffix = sourcePath.slice(prefix.length);
  if (!suffix || !validStoragePath(`${targetBusinessId}/${suffix}`)) return null;
  return `${targetBusinessId}/${suffix}`;
}

async function uploadBackupLogo(
  supabase: SupabaseClient,
  logoUrl: string,
  sourceBusinessId: string,
  targetBusinessId: string,
): Promise<RestoredLogoResult> {
  const normalized = normalizeBrandLogoUrl(logoUrl);
  if (!normalized.ok || !normalized.url) {
    return { logoUrl: "", uploaded: false, warning: "El backup no tiene un logo válido." };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const location = parseBackupStorageUrl(normalized.url, supabaseUrl);
  if (!location) {
    return { logoUrl: normalized.url, uploaded: false };
  }

  if (sourceBusinessId === targetBusinessId) {
    return { logoUrl: normalized.url, uploaded: false };
  }

  if (!sourceBusinessId) {
    return {
      logoUrl: normalized.url,
      uploaded: false,
      warning: "El backup no identifica el negocio de origen; no se pudo subir el logo.",
    };
  }

  const newPath = targetStoragePath(sourceBusinessId, targetBusinessId, location.path);
  if (!newPath) {
    return {
      logoUrl: normalized.url,
      uploaded: false,
      warning: "El logo del backup no pertenece al negocio de origen; se mantuvo su URL original.",
    };
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from(location.bucket)
    .download(location.path);
  if (downloadError || !blob) {
    console.error("restore backup logo download error:", downloadError);
    return {
      logoUrl: normalized.url,
      uploaded: false,
      warning: "No se pudo descargar el logo del backup original; se mantuvo su URL.",
    };
  }
  if (blob.size > MAX_LOGO_BYTES) {
    return {
      logoUrl: normalized.url,
      uploaded: false,
      warning: "El logo del backup supera el máximo de 2 MB; se mantuvo su URL original.",
    };
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from(location.bucket)
    .upload(newPath, bytes, {
      contentType: blob.type || "application/octet-stream",
      upsert: true,
    });
  if (uploadError) {
    console.error("restore backup logo upload error:", uploadError);
    return {
      logoUrl: normalized.url,
      uploaded: false,
      warning: "No se pudo subir el logo al almacenamiento del negocio; se mantuvo su URL original.",
    };
  }

  const { data: publicData } = supabase.storage
    .from(location.bucket)
    .getPublicUrl(newPath);
  const publicUrl = publicData.publicUrl;
  return {
    logoUrl: `${publicUrl}?t=${Date.now()}`,
    uploaded: true,
  };
}

export async function applyRestoredBackupLogo(
  supabase: SupabaseClient,
  targetBusinessId: string,
  backup: unknown,
  payload: JsonObject,
): Promise<RestoredLogoResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const sourceBusinessId = cleanString(
    isObject(backup) ? backup.business_id : "",
  );
  const candidates = collectBackupLogoCandidates(payload, backup);
  const logoUrl = pickLogoUrl(candidates, supabaseUrl, sourceBusinessId);
  if (!logoUrl) return { logoUrl: "", uploaded: false };

  const uploadedLogo = await uploadBackupLogo(
    supabase,
    logoUrl,
    sourceBusinessId,
    targetBusinessId,
  );
  if (!uploadedLogo.logoUrl) return uploadedLogo;

  try {
    await syncBrandLogo(supabase, targetBusinessId, uploadedLogo.logoUrl);
    const { error: adminError } = await supabase
      .from("admin_users")
      .update({ avatar_url: uploadedLogo.logoUrl })
      .eq("business_id", targetBusinessId);
    if (adminError) throw adminError;
  } catch (err) {
    console.error("restore backup logo sync error:", err);
    return {
      ...uploadedLogo,
      warning: "Se restauró el backup, pero no se pudo aplicar el logo en todos los perfiles.",
    };
  }

  return uploadedLogo;
}
