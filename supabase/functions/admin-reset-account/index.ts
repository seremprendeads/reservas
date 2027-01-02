import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateToken,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
  jsonAccessDenied,
  checkBioAccess,
  checkRateLimit,
  corsHeaders,
} from "../_shared/auth.ts";

// ============================================================================
// admin-reset-account
//
// Borra el contenido y la configuración de los módulos del negocio autenticado
// y restaura branding, settings y configuración general a sus valores iniciales.
// Conserva acceso, usuarios, plan, logo del perfil, medios de pago y dominios.
// Usa checkBioAccess para que funcione en cualquier cuenta activa, igual que el
// sistema de backup.
// ============================================================================

const RESET_RATE_LIMIT = 3;
const RESET_RATE_WINDOW_MS = 10 * 60 * 1000;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const auth = await authenticateToken(req);
    if ("error" in auth) return jsonUnauthorized();

    const access = await checkBioAccess(auth.businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const rate = checkRateLimit(
      `reset-account:${auth.businessId}`,
      RESET_RATE_LIMIT,
      RESET_RATE_WINDOW_MS,
    );
    if (!rate.allowed) {
      return jsonError("Demasiados reseteos seguidos. Esperá unos minutos.", 429);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonError("Datos inválidos.", 400);
    }

    if (!isObject(body) || body.confirm_reset !== true) {
      return jsonError("Confirmá que querés resetear la cuenta a cero.", 400);
    }

    const supabase = createServiceClient();
    const { data, error } = await supabase.rpc("reset_business_account", {
      p_business_id: auth.businessId,
      p_admin_email: auth.admin.email,
    });

    if (error) {
      const raw = error.message || String(error);
      if (raw.includes("reset_invalid")) {
        const detail = raw.split("reset_invalid:")[1] || "datos inválidos";
        return jsonError(`No se pudo resetear la cuenta: ${detail}`, 400);
      }
      if (raw.includes("admin_invalid")) {
        return jsonError("Tu usuario no tiene acceso a este negocio.", 403);
      }
      console.error("admin-reset-account RPC error:", error);
      throw error;
    }

    return jsonSuccess({ success: true, result: data });
  } catch (err) {
    console.error("admin-reset-account error:", err);
    return jsonError("No se pudo resetear la cuenta.", 500);
  }
});
