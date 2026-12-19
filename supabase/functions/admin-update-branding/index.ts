import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authenticateToken, createServiceClient, jsonSuccess, jsonError, jsonUnauthorized, jsonAccessDenied, checkBusinessAccess, corsHeaders } from "../_shared/auth.ts";
import { normalizarBranding } from "../_shared/branding.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ('error' in auth) {
      return jsonUnauthorized();
    }

    const access = await checkBusinessAccess(auth.businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, "reason" in access ? access.reason : undefined);
    }

    const body = await req.json();
    const normalized = normalizarBranding(body);
    if (!normalized.ok) {
      return jsonError(normalized.error, 400);
    }

    const { shop_config, ...branding } = normalized.value;
    const hasShopConfig = Object.prototype.hasOwnProperty.call(body, "shop_config");

    const supabase = createServiceClient();
    const { error } = await supabase
      .from("branding")
      .upsert({
        business_id: auth.businessId,
        ...branding,
        ...(hasShopConfig ? { shop_config } : {}),
        updated_at: new Date().toISOString(),
      }, { onConflict: "business_id" });

    if (error) throw error;

    return jsonSuccess();
  } catch (err) {
    console.error("admin-update-branding error:", err);
    return jsonError("Error interno");
  }
});
