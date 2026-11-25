import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateAdmin,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
  jsonAccessDenied,
  corsHeaders,
  checkRateLimit,
} from "../_shared/auth.ts";
import { signToken } from "../_shared/jwt.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    // Rate limiting: máx 10 intentos por IP por minuto
    const ip =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const rl = checkRateLimit(`admin-login:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError("Demasiados intentos. Esperá un momento.", 429);
    }

    const { email, password } = await req.json();

    if (!email || !password) {
      return jsonError("Email y contraseña requeridos", 400);
    }

    const cleanEmail = (email || "").trim().toLowerCase();
    const auth = await authenticateAdmin(cleanEmail, password);
    if ("error" in auth) {
      return jsonUnauthorized();
    }

    const jwtSecret = Deno.env.get("JWT_SECRET");
    if (!jwtSecret) {
      return jsonError("JWT_SECRET no configurado", 500);
    }

    const token = await signToken(
      {
        sub: auth.admin.id,
        email: auth.admin.email,
        business_id: auth.businessId,
      },
      jwtSecret,
      24
    );

    const supabase = createServiceClient();

    // Check trial status
    const { data: biz, error: bizError } = await supabase
      .from("businesses")
      .select("is_active, trial_ends_at, is_trial, plan")
      .eq("id", auth.businessId)
      .maybeSingle();

    if (bizError) {
      console.error("admin-login business lookup error:", bizError);
      return jsonError("Error interno", 500);
    }

    if (!biz) {
      return jsonAccessDenied("No se encontró el negocio asociado. Contactá soporte.", "business_not_found");
    }

    if (!biz.is_active) {
      return jsonAccessDenied("Cuenta suspendida. Contactá soporte.", "suspended");
    }

    const trialExpired =
      biz?.is_trial &&
      biz?.trial_ends_at &&
      new Date(biz.trial_ends_at) < new Date();
    // Solo devolvemos fecha si el negocio está realmente en prueba. Si ya tiene
    // un plan pago, no debe quedar una fecha vieja que dispare el aviso de
    // "prueba por vencer" en el panel.
    const trialEndsAt = biz?.is_trial ? (biz.trial_ends_at || null) : null;

    return jsonSuccess({
      success: true,
      name: auth.admin.name,
      business_id: auth.businessId,
      token,
      trial_ends_at: trialEndsAt,
      trial_expired: trialExpired,
      // must_change_password: si es true, el frontend debe forzar el cambio antes de mostrar el panel
      must_change_password: auth.admin.must_change_password === true,
    });
  } catch (err) {
    console.error("admin-login error:", err);
    return jsonError("Error interno");
  }
});
