import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  createServiceClient,
  jsonSuccess,
  jsonError,
  corsHeaders,
} from "../_shared/auth.ts";

// ============================================================================
// public-popup-promotion
//
// Devuelve la promoción que el negocio marcó para mostrar en el popup de su
// sitio web (show_in_popup). La tabla promotions NO tiene lectura pública, así
// que el popup lee por acá con service_role y solo recibe lo que se muestra al
// visitante: imagen, código y textos. Nunca expone usos internos ni la lista
// completa de códigos.
//
// Reglas: activa, con imagen, dentro de fechas y con usos disponibles.
// Body: { business_slug }
// ============================================================================

interface PromoRow {
  id: string;
  name: string;
  description: string | null;
  code: string;
  image_url: string | null;
  discount_type: string;
  discount_value: number;
  applies_to: string;
  max_uses: number | null;
  uses_count: number;
  starts_at: string | null;
  ends_at: string | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { business_slug } = await req.json();
    if (!business_slug) return jsonError("Falta el negocio", 400);

    const supabase = createServiceClient();

    const { data: business } = await supabase
      .from("businesses")
      .select("id")
      .eq("slug", business_slug)
      .eq("is_active", true)
      .maybeSingle();

    if (!business) return jsonSuccess({ success: true, promotion: null });

    const { data: promos } = await supabase
      .from("promotions")
      .select("id, name, description, code, image_url, discount_type, discount_value, applies_to, max_uses, uses_count, starts_at, ends_at")
      .eq("business_id", business.id)
      .eq("show_in_popup", true)
      .eq("is_active", true)
      .not("image_url", "is", null)
      .order("updated_at", { ascending: false })
      .limit(5);

    const ahora = Date.now();
    const promo = ((promos || []) as PromoRow[]).find((p) => {
      if (!p.image_url) return false;
      if (p.starts_at && new Date(p.starts_at).getTime() > ahora) return false;
      if (p.ends_at && new Date(p.ends_at).getTime() < ahora) return false;
      if (p.max_uses !== null && p.uses_count >= p.max_uses) return false;
      return true;
    });

    if (!promo) return jsonSuccess({ success: true, promotion: null });

    return jsonSuccess({
      success: true,
      promotion: {
        id: promo.id,
        name: promo.name,
        description: promo.description,
        code: promo.code,
        image_url: promo.image_url,
        discount_type: promo.discount_type,
        discount_value: promo.discount_value,
        applies_to: promo.applies_to,
      },
    });
  } catch (err) {
    console.error("public-popup-promotion error:", err);
    // Ante un error preferimos no mostrar popup antes que romper la landing.
    return jsonSuccess({ success: true, promotion: null });
  }
});
