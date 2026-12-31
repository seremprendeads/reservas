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
import { sanitizeClientForm } from "../_shared/client-form.ts";
import { sanitizeLandingContent } from "../_shared/landing-security.ts";
import { buildBrandingSync, mergeBioTextStyles } from "../_shared/theme-sync.ts";
import { resolveBioSlug } from "../_shared/bio-profile.ts";
import { buildPlanServices } from "../_shared/plan-services.ts";

// ============================================================================
// admin-manage-landing
//
// Reemplaza las cinco operaciones que el panel hacia directo sobre
// landing_pages con la clave publica: leer, crear, actualizar y publicar.
//
// POR QUE EXISTE:
// Las reglas de la tabla solo verificaban que el negocio existiera y tuviera el
// modulo. No verificaban que quien escribe sea el duenio, porque sin identidad
// la base no tiene con que hacerlo. Es decir: cualquiera podia editar o borrar
// el sitio web de cualquier negocio.
//
// Acá el business_id sale de authenticateToken(), que valida la firma del JWT y
// relee admin_users en la base. Nunca se acepta un business_id del cliente.
//
// ACCIONES:
//   get      devuelve la landing del negocio (incluye borradores)
//   save     crea o actualiza el borrador
//   publish  guarda y marca como publicada
// ============================================================================

interface Payload {
  action?: string;
  sections?: unknown;
  theme?: unknown;
  template?: string;
  visible_sections?: string[];
  logo_url?: string | null;
  form?: unknown;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ("error" in auth) {
      return jsonUnauthorized();
    }

    const businessId = auth.businessId;

    const access = await checkBusinessAccess(businessId, "landing");
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const body: Payload = await req.json();
    const action = body.action || "get";

    const supabase = createServiceClient();

    // ── Formulario para generar la web con IA ────────────────────────────
    if (action === "get_client_form") {
      const { data, error } = await supabase
        .from("landing_client_forms")
        .select("data, updated_at")
        .eq("business_id", businessId)
        .maybeSingle();
      if (error) throw error;
      return jsonSuccess({ success: true, form: data?.data ?? null });
    }

    if (action === "save_client_form") {
      const form = sanitizeClientForm(body.form);
      if (!form) return jsonError("Formulario inválido", 400);
      const { error } = await supabase
        .from("landing_client_forms")
        .upsert(
          {
            business_id: businessId,
            data: form,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id" },
        );
      if (error) throw error;
      return jsonSuccess({ success: true });
    }

    const syncThemeToModules = async (
      rawTheme: unknown,
      rawSections?: unknown,
      rawLogoUrl?: unknown,
    ) => {
      const content = sanitizeLandingContent({
        theme: rawTheme,
        sections: rawSections,
        logo_url: rawLogoUrl,
      });
      if (!content.ok) return { ok: false as const, error: content.error };

      const { data: existingBranding, error: brandingError } = await supabase
        .from("branding")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle();
      if (brandingError) throw brandingError;

      const sync = buildBrandingSync(
        content.value.theme,
        existingBranding,
        content.value.sections,
        content.value.logo_url,
      );
      if (!sync.ok) return { ok: false as const, error: sync.error };

      const { error: upsertError } = await supabase
        .from("branding")
        .upsert(
          {
            business_id: businessId,
            ...sync.branding,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id" },
        );
      if (upsertError) throw upsertError;

      const { data: profiles, error: profilesError } = await supabase
        .from("bio_profiles")
        .select("id, text_styles")
        .eq("business_id", businessId);
      if (profilesError) throw profilesError;

      let bioUpdated = 0;
      let bioCreated = false;
      const profileRows = profiles ?? [];
      const hasBrandIdentity = Boolean(sync.bio.name || sync.bio.description || sync.bio.avatar_url);

      if (profileRows.length === 0 && hasBrandIdentity) {
        const { data: business, error: businessError } = await supabase
          .from("businesses")
          .select("slug, name")
          .eq("id", businessId)
          .maybeSingle();
        if (businessError) throw businessError;

        const bioSlug = resolveBioSlug(business?.slug || "");
        if (bioSlug.ok) {
          const { data: slugConflict, error: slugConflictError } = await supabase
            .from("bio_profiles")
            .select("id")
            .eq("slug", bioSlug.slug)
            .neq("business_id", businessId)
            .limit(1)
            .maybeSingle();
          if (slugConflictError) throw slugConflictError;

          if (!slugConflict) {
            const { error: createError } = await supabase
              .from("bio_profiles")
              .insert({
                business_id: businessId,
                admin_email: auth.admin.email,
                slug: bioSlug.slug,
                name: sync.bio.name || business?.name || "",
                description: sync.bio.description,
                avatar_url: sync.bio.avatar_url || null,
                primary_color: sync.bio.primary_color,
                text_styles: mergeBioTextStyles(
                  null,
                  sync.bio.headingStack,
                  sync.bio.bodyStack,
                ),
                updated_at: new Date().toISOString(),
              });
            if (createError) {
              if (createError.code !== "23505") throw createError;
            } else {
              bioCreated = true;
            }
          }
        }
      } else if (profileRows.length > 0) {
        for (const profile of profileRows) {
          const update: Record<string, unknown> = {
            primary_color: sync.bio.primary_color,
            text_styles: mergeBioTextStyles(
              profile.text_styles,
              sync.bio.headingStack,
              sync.bio.bodyStack,
            ),
            updated_at: new Date().toISOString(),
          };
          if (sync.bio.name) update.name = sync.bio.name;
          if (sync.bio.description) update.description = sync.bio.description;
          if (sync.bio.avatar_url) update.avatar_url = sync.bio.avatar_url;

          const { error } = await supabase
            .from("bio_profiles")
            .update(update)
            .eq("id", profile.id)
            .eq("business_id", businessId);
          if (error) throw error;
          bioUpdated += 1;
        }
      }

      return { ok: true as const, bioUpdated, bioCreated };
    };

    // Refleja la seccion Planes en servicios de Reservas (con su pack), sin
    // tocar los servicios creados manualmente (landing_plan_index IS NULL).
    const syncPlansToServices = async (sections: unknown) => {
      const desired = buildPlanServices(sections);
      const desiredIndexes = new Set(desired.map(plan => plan.index));

      const { data: existing, error: existingError } = await supabase
        .from("services")
        .select("id, landing_plan_index")
        .eq("business_id", businessId)
        .not("landing_plan_index", "is", null);
      if (existingError) throw existingError;

      const rows = existing ?? [];
      const byIndex = new Map<number, string>();
      for (const row of rows) {
        const index = Number(row.landing_plan_index);
        if (Number.isInteger(index)) byIndex.set(index, row.id);
      }

      const toDelete = rows
        .filter(row => !desiredIndexes.has(Number(row.landing_plan_index)))
        .map(row => row.id);

      if (toDelete.length > 0) {
        const { error } = await supabase
          .from("services")
          .delete()
          .in("id", toDelete)
          .eq("business_id", businessId);
        if (error) throw error;
      }

      let created = 0;
      let updated = 0;

      for (const plan of desired) {
        const currentId = byIndex.get(plan.index);
        const payload = {
          name: plan.name,
          description: plan.description,
          price: plan.price,
          image_url: plan.image_url,
          pack: plan.pack,
          sort_order: plan.sort_order,
        };

        if (currentId) {
          const { error } = await supabase
            .from("services")
            .update(payload)
            .eq("id", currentId)
            .eq("business_id", businessId);
          if (error) throw error;
          updated += 1;
        } else {
          const { error } = await supabase
            .from("services")
            .insert({
              ...payload,
              business_id: businessId,
              landing_plan_index: plan.index,
              currency: "ARS",
              is_active: true,
            });
          if (error) throw error;
          created += 1;
        }
      }

      return { created, updated, deleted: toDelete.length };
    };

    // ── Leer ────────────────────────────────────────────────────────────────
    if (action === "get") {
      const { data, error } = await supabase
        .from("landing_pages")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return jsonSuccess({ success: true, landing: data ?? null });
    }

    // ── Sincronizar tema a Reservas / Bio / Tienda ────────────────────────
    // Se llama al aplicar una plantilla JSON y también al guardar/publicar
    // la landing (ver más abajo). Copia colores, tipografías e identidad de
    // marca (logo, título, subtítulo y fondo) sin pisar lo que ya exista si la
    // landing no trae ese dato.
    if (action === "sync_theme") {
      if (!body.theme || typeof body.theme !== "object") {
        return jsonError("Tema inválido", 400);
      }
      const synced = await syncThemeToModules(body.theme, body.sections, body.logo_url);
      if (!synced.ok) return jsonError(synced.error, 400);
      return jsonSuccess({
        success: true,
        synced: {
          branding: true,
          bio: synced.bioUpdated,
          bio_created: synced.bioCreated,
        },
      });
    }

    if (action !== "save" && action !== "publish") {
      return jsonError("Acción inválida", 400);
    }

    // El cliente ya valida, pero acá se revalida todo el contenido antes de
    // guardarlo: límites de tamaño, claves peligrosas, URLs ejecutables y
    // valores de estilo fuera de rango.
    const content = sanitizeLandingContent(body);
    if (!content.ok) {
      return jsonError(content.error, 400);
    }

    // ── Guardar o publicar ──────────────────────────────────────────────────
    const { data: business, error: businessError } = await supabase
      .from("businesses")
      .select("slug")
      .eq("id", businessId)
      .maybeSingle();

    if (businessError) throw businessError;

    const slugResult = resolveLandingSlug(business?.slug || "");
    if (!slugResult.ok) {
      return jsonError(slugResult.error, slugResult.status);
    }

    const { data: slugConflict, error: slugConflictError } = await supabase
      .from("landing_pages")
      .select("id")
      .eq("slug", slugResult.slug)
      .neq("business_id", businessId)
      .limit(1)
      .maybeSingle();

    if (slugConflictError) throw slugConflictError;
    if (slugConflict) {
      return jsonError("Ese slug ya está en uso por otra landing. Elegí otro.", 409);
    }

    const campos = {
      sections: content.value.sections,
      theme: content.value.theme,
      template: content.value.template,
      visible_sections: content.value.visible_sections,
      logo_url: content.value.logo_url,
      slug: slugResult.slug,
      updated_at: new Date().toISOString(),
    };

    // La landing existente se busca por negocio, no por un id que mande el
    // cliente: asi no se puede escribir sobre la landing de otro.
    const { data: existente } = await supabase
      .from("landing_pages")
      .select("id")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let landingId: string | null = existente?.id ?? null;

    if (landingId) {
      const { error } = await supabase
        .from("landing_pages")
        .update(campos)
        .eq("id", landingId)
        .eq("business_id", businessId);
      if (error) {
        if (error.code === "23505") {
          return jsonError("Ese slug ya está en uso por otra landing. Elegí otro.", 409);
        }
        throw error;
      }
    } else {
      const { data, error } = await supabase
        .from("landing_pages")
        .insert({ ...campos, business_id: businessId, status: "draft" })
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") {
          return jsonError("Ese slug ya está en uso por otra landing. Elegí otro.", 409);
        }
        throw error;
      }
      landingId = data.id;
    }

    if (action === "publish" && landingId) {
      const { error } = await supabase
        .from("landing_pages")
        .update({ status: "published", updated_at: new Date().toISOString() })
        .eq("id", landingId)
        .eq("business_id", businessId);
      if (error) throw error;
    }

    const synced = await syncThemeToModules(
      content.value.theme,
      content.value.sections,
      content.value.logo_url,
    );
    if (!synced.ok) throw new Error(synced.error);
    const plansSynced = await syncPlansToServices(content.value.sections);
    const themeSynced = {
      branding: true as const,
      bio: synced.bioUpdated,
      plans: plansSynced,
    };

    const { data: actualizada } = await supabase
      .from("landing_pages")
      .select("*")
      .eq("id", landingId)
      .eq("business_id", businessId)
      .maybeSingle();

    return jsonSuccess({ success: true, id: landingId, landing: actualizada ?? null, synced: themeSynced });
  } catch (err) {
    console.error("admin-manage-landing error:", err);
    return jsonError("Error interno");
  }
});