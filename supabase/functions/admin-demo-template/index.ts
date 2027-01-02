import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateToken,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
  jsonAccessDenied,
  checkBusinessAccess,
  corsHeaders,
} from "../_shared/auth.ts";
import { resolveLandingSlug } from "../_shared/slug.ts";
import { resolveBioSlug } from "../_shared/bio-profile.ts";
import { sanitizeLandingContent } from "../_shared/landing-security.ts";
import { buildBrandingSync } from "../_shared/theme-sync.ts";
import { buildPlanServices } from "../_shared/plan-services.ts";
import { validateDemoTemplate, validateTemplateBackgrounds } from "../_shared/demo-security.ts";

// ============================================================================
// admin-demo-template
//
// get              → estado actual de Landing, Branding, Bio, productos demo y Planes.
// apply            → valida el bloque `demo`, arma los payloads y llama a la RPC atómica
//                    public.apply_demo_template(). El negocio sale del token, nunca del
//                    cliente.
// apply_backgrounds → aplica solo los fondos de Reservas/Bio del template, sin exigir
//                    el bloque demo completo.
// reset            → compatibilidad con el frontend anterior; el nuevo usa
//                    admin-reset-account. Borra el contenido/configuración y restaura
//                    valores iniciales mediante public.reset_business_account().
// ============================================================================

const DEFAULT_PRODUCT_LIMIT = 12;

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonErrorWith(
  error: string,
  status: number,
  extra: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify({ success: false, error, ...extra }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function cloneObj(value: unknown): Obj {
  if (!isObj(value)) return {};
  return JSON.parse(JSON.stringify(value)) as Obj;
}

function ensureObj(root: Obj, key: string): Obj {
  if (!isObj(root[key])) root[key] = {};
  return root[key] as Obj;
}

function mapRpcError(message: string): Response | null {
  const raw = message || "";

  if (raw.includes("overwrite_confirmation_required")) {
    return jsonErrorWith(
      "Ya tenés imágenes propias en la Landing, el branding o la Bio. Confirmá si querés reemplazarlas por las de la plantilla demo.",
      409,
      { code: "overwrite_confirmation_required", requires_confirmation: true },
    );
  }

  const limitMatch = raw.match(/product_limit_exceeded:(\d+)/);
  if (limitMatch) {
    return jsonErrorWith(
      `Llegaste al límite de ${limitMatch[1]} productos activos de tu plan. La plantilla demo no se aplicó.`,
      403,
      { code: "product_limit_exceeded" },
    );
  }

  if (raw.includes("landing_slug_taken")) {
    return jsonErrorWith(
      "Ese slug de landing ya está en uso por otro negocio. Elegí otro antes de aplicar la plantilla demo.",
      409,
      { code: "landing_slug_taken" },
    );
  }

  if (raw.includes("bio_slug_taken")) {
    return jsonErrorWith(
      "El enlace de Bio de este negocio ya está en uso. Cambiá el slug del negocio o creá la Bio manualmente antes de aplicar la plantilla demo.",
      409,
      { code: "bio_slug_taken" },
    );
  }

  if (raw.includes("module_not_allowed")) {
    return jsonErrorWith(
      "Esta sección no está incluida en tu plan. Actualizá tu membresía para activarla.",
      403,
      { code: "module_not_allowed" },
    );
  }

  if (raw.includes("admin_invalid")) {
    return jsonErrorWith("No autorizado", 401, { code: "admin_invalid" });
  }

  if (raw.includes("demo_invalid")) {
    const detail = raw.split("demo_invalid:")[1] || "datos inválidos";
    return jsonErrorWith(`La plantilla demo no es válida: ${detail}`, 400, {
      code: "demo_invalid",
    });
  }

  if (raw.includes("reset_invalid")) {
    const detail = raw.split("reset_invalid:")[1] || "datos inválidos";
    return jsonErrorWith(`No se pudo resetear la cuenta: ${detail}`, 400, {
      code: "reset_invalid",
    });
  }

  return null;
}

async function buildState(
  supabase: ReturnType<typeof createServiceClient>,
  businessId: string,
) {
  const [landingRes, brandingRes, bioRes, productsRes, businessRes, servicesRes] =
    await Promise.all([
      supabase
        .from("landing_pages")
        .select("id, slug, status, template, logo_url, updated_at")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("branding")
        .select("logo_url, background_image_url, title, subtitle, primary_color, font_heading, font_body, updated_at")
        .eq("business_id", businessId)
        .maybeSingle(),
      supabase
        .from("bio_profiles")
        .select("id, slug, avatar_url, bg_image_url, bg_type, primary_color, updated_at")
        .eq("business_id", businessId)
        .order("created_at", { ascending: true }),
      supabase
        .from("shop_products")
        .select("id, demo_key, name, price, image, images, is_active, deleted_at, sort_order")
        .eq("business_id", businessId)
        .not("demo_key", "is", null)
        .order("demo_key", { ascending: true }),
      supabase
        .from("businesses")
        .select("product_limit")
        .eq("id", businessId)
        .maybeSingle(),
      supabase
        .from("services")
        .select("id, landing_plan_index, name, price, sort_order")
        .eq("business_id", businessId)
        .not("landing_plan_index", "is", null)
        .order("landing_plan_index", { ascending: true }),
    ]);

  if (landingRes.error) throw landingRes.error;
  if (brandingRes.error) throw brandingRes.error;
  if (bioRes.error) throw bioRes.error;
  if (productsRes.error) throw productsRes.error;
  if (businessRes.error) throw businessRes.error;
  if (servicesRes.error) throw servicesRes.error;

  const { count: activeCount, error: countError } = await supabase
    .from("shop_products")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("is_active", true)
    .is("deleted_at", null);
  if (countError) throw countError;

  const productLimit = businessRes.data?.product_limit ?? DEFAULT_PRODUCT_LIMIT;

  return {
    landing: landingRes.data ?? null,
    branding: brandingRes.data ?? null,
    bio_profiles: bioRes.data ?? [],
    demo_products: productsRes.data ?? [],
    services: servicesRes.data ?? [],
    product_limit: productLimit,
    active_products: activeCount ?? 0,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ("error" in auth) return jsonUnauthorized();

    const businessId = auth.businessId;
    const access = await checkBusinessAccess(businessId, "landing");
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const body = (await req.json()) as {
      action?: string;
      template?: unknown;
      template_json?: string;
      confirm_overwrite?: boolean;
      confirm_reset?: boolean;
    };
    const action = body.action || "get";
    const supabase = createServiceClient();

    if (action === "get") {
      const state = await buildState(supabase, businessId);
      return jsonSuccess({ success: true, state });
    }

    if (action === "reset") {
      if (body.confirm_reset !== true) {
        return jsonError("Confirmá que querés resetear la cuenta.", 400);
      }

      const { data, error } = await supabase.rpc("reset_business_account", {
        p_business_id: businessId,
        p_admin_email: auth.admin.email,
      });

      if (error) {
        const mapped = mapRpcError(error.message || String(error));
        if (mapped) return mapped;
        throw error;
      }

      const state = await buildState(supabase, businessId);
      return jsonSuccess({ success: true, result: data, state });
    }

    if (action === "apply_backgrounds") {
      const backgroundsValidation = validateTemplateBackgrounds(body);
      if (!backgroundsValidation.ok) {
        return jsonError(backgroundsValidation.error, 400);
      }
      const {
        branding_background_url: brandingBackground,
        bio_background_url: bioBackground,
      } = backgroundsValidation.value;

      if (!brandingBackground && !bioBackground) {
        return jsonError("No hay fondos para aplicar.", 400);
      }

      const [brandingRes, bioRes] = await Promise.all([
        supabase
          .from("branding")
          .select("business_id, background_image_url")
          .eq("business_id", businessId)
          .maybeSingle(),
        supabase
          .from("bio_profiles")
          .select("id, bg_image_url")
          .eq("business_id", businessId),
      ]);

      if (brandingRes.error) throw brandingRes.error;
      if (bioRes.error) throw bioRes.error;

      const existingBrandingBg = typeof brandingRes.data?.background_image_url === "string"
        ? brandingRes.data.background_image_url.trim()
        : "";
      const bioProfiles = bioRes.data ?? [];

      const brandingWouldOverwrite = Boolean(
        brandingBackground &&
        existingBrandingBg &&
        existingBrandingBg !== brandingBackground
      );
      const bioWouldOverwrite = Boolean(
        bioBackground &&
        bioProfiles.some((profile) => {
          const current = typeof profile.bg_image_url === "string" ? profile.bg_image_url.trim() : "";
          return current !== "" && current !== bioBackground;
        })
      );

      if ((brandingWouldOverwrite || bioWouldOverwrite) && body.confirm_overwrite !== true) {
        return jsonErrorWith(
          "Ya tenés imágenes propias cargadas en Reservas o Bio. Confirmá si querés reemplazarlas por las del template.",
          409,
          { code: "overwrite_confirmation_required", requires_confirmation: true },
        );
      }

      const now = new Date().toISOString();

      if (brandingBackground) {
        const { error } = await supabase
          .from("branding")
          .upsert(
            {
              business_id: businessId,
              background_image_url: brandingBackground,
              updated_at: now,
            },
            { onConflict: "business_id" },
          );
        if (error) throw error;
      }

      if (bioBackground) {
        if (bioProfiles.length > 0) {
          const { error } = await supabase
            .from("bio_profiles")
            .update({
              bg_image_url: bioBackground,
              bg_type: "image",
              updated_at: now,
            })
            .eq("business_id", businessId);
          if (error) throw error;
        } else {
          const { data: business, error: businessError } = await supabase
            .from("businesses")
            .select("slug, name")
            .eq("id", businessId)
            .maybeSingle();
          if (businessError) throw businessError;
          if (!business) return jsonError("Negocio no encontrado", 404);

          const bioSlugResult = resolveBioSlug(business.slug || "");
          if (!bioSlugResult.ok) {
            return jsonError(bioSlugResult.error, bioSlugResult.status);
          }

          const { error: insertError } = await supabase
            .from("bio_profiles")
            .insert({
              business_id: businessId,
              admin_email: auth.admin.email,
              slug: bioSlugResult.slug,
              name: business.name || "",
              bg_type: "image",
              bg_image_url: bioBackground,
              updated_at: now,
            });
          if (insertError) {
            if (insertError.code === "23505") {
              return jsonErrorWith(
                "El enlace de Bio de este negocio ya está en uso. Cambiá el slug del negocio o cargá el fondo desde el constructor de Bio.",
                409,
                { code: "bio_slug_taken" },
              );
            }
            throw insertError;
          }
        }
      }

      const state = await buildState(supabase, businessId);
      return jsonSuccess({ success: true, state });
    }

    if (action !== "apply") {
      return jsonError("Acción inválida", 400);
    }

    // ── Parsear y validar el bloque demo ─────────────────────────────────
    let rawTemplate: unknown = body.template;
    if (rawTemplate === undefined && typeof body.template_json === "string") {
      try {
        rawTemplate = JSON.parse(body.template_json);
      } catch {
        return jsonError("JSON inválido.", 400);
      }
    }
    if (typeof rawTemplate === "string") {
      try {
        rawTemplate = JSON.parse(rawTemplate);
      } catch {
        return jsonError("JSON inválido.", 400);
      }
    }
    if (!isObj(rawTemplate)) {
      return jsonError("La plantilla debe ser un objeto JSON.", 400);
    }

    const demoValidation = validateDemoTemplate(rawTemplate);
    if (!demoValidation.ok) {
      return jsonError(demoValidation.error, 400);
    }
    const demo = demoValidation.value;

    // ── Armar la landing con las piezas demo ─────────────────────────────
    const sections = cloneObj(rawTemplate.sections);
    if (demo.landing.logo_url) {
      ensureObj(sections, "header").logo_image_url = demo.landing.logo_url;
      ensureObj(sections, "hero").logo_url = demo.landing.logo_url;
    }
    if (demo.landing.background_image_url) {
      ensureObj(sections, "hero").background_image = demo.landing.background_image_url;
    }
    ensureObj(sections, "gallery").images = demo.landing.gallery.map((item) => ({
      url: item.url,
      title: item.title,
      description: item.description,
    }));

    const content = sanitizeLandingContent({
      sections,
      theme: rawTemplate.theme,
      template: rawTemplate.template,
      visible_sections: rawTemplate.visible_sections,
      logo_url: demo.landing.logo_url,
    });
    if (!content.ok) return jsonError(content.error, 400);

    const [brandingRes, businessRes, bioRes] = await Promise.all([
      supabase
        .from("branding")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle(),
      supabase
        .from("businesses")
        .select("slug, name, product_limit")
        .eq("id", businessId)
        .maybeSingle(),
      supabase
        .from("bio_profiles")
        .select("id, slug")
        .eq("business_id", businessId)
        .limit(1),
    ]);

    if (brandingRes.error) throw brandingRes.error;
    if (businessRes.error) throw businessRes.error;
    if (bioRes.error) throw bioRes.error;

    const business = businessRes.data;
    if (!business) return jsonError("Negocio no encontrado", 404);

    const sync = buildBrandingSync(content.value.theme, brandingRes.data ?? null);
    if (!sync.ok) return jsonError(sync.error, 400);

    const brandingPayload = {
      ...sync.branding,
      logo_url: demo.branding.logo_url,
      background_image_url: demo.branding.background_image_url,
    };

    const slugResult = resolveLandingSlug(business.slug || "");
    if (!slugResult.ok) return jsonError(slugResult.error, slugResult.status);

    const hasBio = (bioRes.data ?? []).length > 0;
    let bioSlug = "";
    if (!hasBio) {
      const bioSlugResult = resolveBioSlug(business.slug || "");
      if (!bioSlugResult.ok) {
        return jsonError(bioSlugResult.error, bioSlugResult.status);
      }
      bioSlug = bioSlugResult.slug;
    }

    const bioPayload = {
      avatar_url: demo.bio.avatar_url,
      bg_image_url: demo.bio.bg_image_url,
      slug: bioSlug,
      heading_stack: sync.bio.headingStack,
      body_stack: sync.bio.bodyStack,
      primary_color: sync.bio.primary_color,
    };

    const servicesPayload = buildPlanServices(content.value.sections);
    const landingPayload = {
      ...content.value,
      slug: slugResult.slug,
    };

    // ── Aplicar en una sola transacción ──────────────────────────────────
    const { data, error } = await supabase.rpc("apply_demo_template", {
      p_business_id: businessId,
      p_admin_email: auth.admin.email,
      p_landing: landingPayload,
      p_branding: brandingPayload,
      p_bio: bioPayload,
      p_products: demo.products,
      p_services: servicesPayload,
      p_confirm_overwrite: body.confirm_overwrite === true,
    });

    if (error) {
      const mapped = mapRpcError(error.message || String(error));
      if (mapped) return mapped;
      throw error;
    }

    const state = await buildState(supabase, businessId);
    return jsonSuccess({ success: true, result: data, state });
  } catch (err) {
    console.error("admin-demo-template error:", err);
    return jsonError("Error interno");
  }
});
