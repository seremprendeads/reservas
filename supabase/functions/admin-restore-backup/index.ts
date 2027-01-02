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
import {
  BackupError,
  MAX_BACKUP_BYTES,
  buildRestorePayload,
  isObject,
  mapRpcError,
} from "../_shared/restore-backup.ts";
import { applyRestoredBackupLogo } from "../_shared/backup-logo-restore.ts";

// ============================================================================
// admin-restore-backup
//
// Restaura el setup de un negocio a partir de un backup generado por
// admin-backup. El business_id sale siempre del JWT verificado, nunca del body.
// Se usa checkBioAccess para que funcione en cualquier plan activo (igual que
// admin-backup); el limite de productos se sigue validando en la RPC.
//
// Solo restaura datos de configuracion/diseno: branding, datos legales,
// servicios, disponibilidad, settings, Bio, sitio web, catalogo de tienda y
// promociones. No toca reservas, pedidos, clientes, usuarios ni credenciales.
// ============================================================================

const RESTORE_RATE_LIMIT = 5;
const RESTORE_RATE_WINDOW_MS = 10 * 60 * 1000;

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
      `restore:${auth.businessId}`,
      RESTORE_RATE_LIMIT,
      RESTORE_RATE_WINDOW_MS,
    );
    if (!rate.allowed) {
      return jsonError("Demasiadas restauraciones seguidas. Esperá unos minutos.", 429);
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > MAX_BACKUP_BYTES) {
      return jsonError("El archivo de backup es demasiado grande (máximo 10 MB).", 413);
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonError("El archivo no es un JSON válido.", 400);
    }

    if (!isObject(body)) return jsonError("Datos inválidos.", 400);
    if (body.confirm_overwrite !== true) {
      return jsonError("Tenés que confirmar que querés reemplazar la configuración actual.", 400);
    }

    const payload = buildRestorePayload(body.backup);

    const supabase = createServiceClient();
    const { data: rpcResult, error: rpcError } = await supabase.rpc("restore_business_backup", {
      p_business_id: auth.businessId,
      p_admin_email: auth.admin.email,
      p_payload: payload,
      p_confirm_overwrite: true,
    });

    if (rpcError) {
      console.error("admin-restore-backup RPC error:", rpcError);
      const mapped = mapRpcError(rpcError.message ?? "");
      return jsonError(mapped.error, mapped.status);
    }

    const logoResult = await applyRestoredBackupLogo(
      supabase,
      auth.businessId,
      body.backup,
      payload,
    );
    if (logoResult.warning) {
      console.warn("admin-restore-backup logo warning:", logoResult.warning);
    }

    if (isObject(payload.client_form)) {
      const { error: formError } = await supabase
        .from("landing_client_forms")
        .upsert(
          {
            business_id: auth.businessId,
            data: payload.client_form,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id" },
        );
      if (formError) {
        console.error("admin-restore-backup client form error:", formError);
        return jsonError("Se restauró la configuración, pero no se pudo guardar el formulario.", 500);
      }
    }

    return jsonSuccess({
      success: true,
      restored: isObject(rpcResult) ? rpcResult.restored : {},
      logo_uploaded: logoResult.uploaded,
      logo_warning: logoResult.warning ?? null,
    });
  } catch (err) {
    if (err instanceof BackupError) {
      return jsonError(err.message, 400);
    }
    console.error("admin-restore-backup error:", err);
    return jsonError("Error interno");
  }
});
