import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authenticateToken, createServiceClient, jsonSuccess, jsonError, jsonUnauthorized, corsHeaders, checkBioAccess, jsonAccessDenied } from "../_shared/auth.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ('error' in auth) {
      return jsonUnauthorized();
    }

    const access = await checkBioAccess(auth.businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const { price, currency } = await req.json();

    const supabase = createServiceClient();
    const { error } = await supabase
      .from("settings")
      .update({ price: parseFloat(price), currency })
      .eq("business_id", auth.businessId);

    if (error) throw error;

    return jsonSuccess();
  } catch (err) {
    console.error("admin-update-settings error:", err);
    return jsonError("Error interno");
  }
});
