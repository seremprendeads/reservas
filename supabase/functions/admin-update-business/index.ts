import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authenticateToken, createServiceClient, jsonSuccess, jsonError, jsonUnauthorized, jsonAccessDenied, checkBusinessAccess, corsHeaders } from "../_shared/auth.ts";
import { resolveBusinessSlug } from "../_shared/slug.ts";

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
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

    const access = await checkBusinessAccess(auth.businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, "reason" in access ? access.reason : undefined);
    }

    const { name } = await req.json();

    if (!name || !name.trim()) {
      return jsonError("El nombre es requerido", 400);
    }

    const slug = slugify(name);
    if (!slug) {
      return jsonError("El nombre no genera un slug válido", 400);
    }

    const supabase = createServiceClient();

    const { data: currentBusiness, error: currentError } = await supabase
      .from("businesses")
      .select("slug")
      .eq("id", auth.businessId)
      .maybeSingle();

    if (currentError) throw currentError;
    if (!currentBusiness) {
      return jsonError("Negocio no encontrado", 404);
    }

    const slugResult = resolveBusinessSlug(currentBusiness.slug, slug);
    if (!slugResult.ok) {
      return jsonError(slugResult.error, slugResult.status);
    }

    const { data: existing, error: existingError } = await supabase
      .from("businesses")
      .select("id")
      .eq("slug", slug)
      .neq("id", auth.businessId)
      .maybeSingle();

    if (existingError) throw existingError;
    if (existing) {
      return jsonError("Ese nombre de URL ya está en uso. Elegí otro.", 409);
    }

    const { data: landingConflict, error: landingConflictError } = await supabase
      .from("landing_pages")
      .select("id")
      .eq("slug", slug)
      .neq("business_id", auth.businessId)
      .limit(1)
      .maybeSingle();

    if (landingConflictError) throw landingConflictError;
    if (landingConflict) {
      return jsonError("Ese nombre de URL ya está en uso por una landing. Elegí otro.", 409);
    }

    if (slug !== currentBusiness.slug) {
      const { data: existingLanding, error: existingLandingError } = await supabase
        .from("landing_pages")
        .select("id")
        .eq("business_id", auth.businessId)
        .limit(1)
        .maybeSingle();

      if (existingLandingError) throw existingLandingError;
      if (existingLanding) {
        return jsonError("No se puede cambiar el slug porque el negocio ya tiene una landing asociada.", 409);
      }
    }

    const { error } = await supabase
      .from("businesses")
      .update({
        name: name.trim(),
        slug,
        updated_at: new Date().toISOString(),
      })
      .eq("id", auth.businessId);

    if (error) {
      if (error.code === "23505") {
        return jsonError("Ese nombre de URL ya está en uso. Elegí otro.", 409);
      }
      throw error;
    }

    return jsonSuccess({ slug });
  } catch (err) {
    console.error("admin-update-business error:", err);
    return jsonError("Error interno");
  }
});
