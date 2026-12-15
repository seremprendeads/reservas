import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authenticateToken, createServiceClient, jsonSuccess, jsonError, jsonUnauthorized, jsonAccessDenied, checkBusinessAccess, corsHeaders } from "../_shared/auth.ts";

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
    const { logo_url, logo_shape, title, subtitle, primary_color, background_color, card_bg_color, text_color, muted_color, caption_color, background_image_url, bg_opacity, overlay_color, header_color, header_opacity, header_title_color, header_description_color, main_title_color, main_description_color, shop_config } = body;

    const supabase = createServiceClient();
    const { error } = await supabase
      .from("branding")
      .upsert({
        business_id: auth.businessId,
        logo_url: logo_url || "",
        logo_shape: logo_shape === "square" ? "square" : "circle",
        title: title || "Reserva tu Turno",
        subtitle: subtitle || "Sistema de Reserva",
        primary_color: primary_color || "#059669",
        background_color: background_color || "#111827",
        card_bg_color: card_bg_color || "#1f2937",
        text_color: text_color || "#ffffff",
        muted_color: muted_color || "#e6e6e6",
        caption_color: caption_color || "#e6e6e6",
        background_image_url: background_image_url || "",
        bg_opacity: bg_opacity ?? 80,
        overlay_color: overlay_color || background_color || "#111827",
        header_color: header_color || primary_color || "#1f2937",
        header_opacity: header_opacity ?? 26,
        header_title_color: header_title_color || text_color || "#ffffff",
        header_description_color: header_description_color || muted_color || "#e6e6e6",
        main_title_color: main_title_color || text_color || "#ffffff",
        main_description_color: main_description_color || caption_color || "#e6e6e6",
        shop_config: shop_config ?? null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "business_id" });

    if (error) throw error;

    return jsonSuccess();
  } catch (err) {
    console.error("admin-update-branding error:", err);
    return jsonError("Error interno");
  }
});
