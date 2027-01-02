import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateMaster,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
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
// master-restore-backup
//
// Permite al Master Admin cargar un backup de BiowebLink (por ejemplo, el setup
// demo de un nicho) sobre un negocio destino ya creado. Usa la misma RPC atomica
// que admin-restore-backup, pero el negocio destino se elige desde el panel
// master y la autenticacion es de master (MASTER_JWT_SECRET).
//
// Restaura solo configuracion/diseno (branding, datos legales, servicios,
// disponibilidad, settings, Bio, sitio web, catalogo y promociones). No toca
// reservas, pedidos, clientes, usuarios ni credenciales del negocio destino.
// ============================================================================

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const ip =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const rl = checkRateLimit(`master-restore-backup:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return jsonError("Demasiadas solicitudes, esperá un momento.", 429);
    }

    const auth = await authenticateMaster(req);
    if ("error" in auth) return jsonUnauthorized();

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

    const businessId = typeof body.business_id === "string" ? body.business_id.trim() : "";
    if (!UUID_RE.test(businessId)) {
      return jsonError("Elegí un negocio destino válido.", 400);
    }

    const payload = buildRestorePayload(body.backup);

    const supabase = createServiceClient();
    const { data: business, error: businessError } = await supabase
      .from("businesses")
      .select("id, name")
      .eq("id", businessId)
      .maybeSingle();

    if (businessError) throw businessError;
    if (!business) {
      return jsonError("El negocio destino no existe.", 404);
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("email")
      .eq("business_id", businessId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (adminError) throw adminError;
    const adminEmail = typeof admin?.email === "string" ? admin.email.trim() : "";
    if (!adminEmail) {
      return jsonError("El negocio destino no tiene un administrador asignado.", 400);
    }

    const { data: rpcResult, error: rpcError } = await supabase.rpc("restore_business_backup", {
      p_business_id: businessId,
      p_admin_email: adminEmail,
      p_payload: payload,
      p_confirm_overwrite: true,
    });

    if (rpcError) {
      console.error("master-restore-backup RPC error:", rpcError);
      const mapped = mapRpcError(rpcError.message ?? "");
      return jsonError(mapped.error, mapped.status);
    }

    const logoResult = await applyRestoredBackupLogo(
      supabase,
      businessId,
      body.backup,
      payload,
    );
    if (logoResult.warning) {
      console.warn("master-restore-backup logo warning:", logoResult.warning);
    }

    if (isObject(payload.client_form)) {
      const { error: formError } = await supabase
        .from("landing_client_forms")
        .upsert(
          {
            business_id: businessId,
            data: payload.client_form,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id" },
        );
      if (formError) {
        console.error("master-restore-backup client form error:", formError);
        return jsonError("Se restauró la configuración, pero no se pudo guardar el formulario.", 500);
      }
    }

    console.log(`Master ${auth.master.email} restored backup into ${businessId}`);

    return jsonSuccess({
      success: true,
      business_id: businessId,
      business_name: business.name,
      restored: isObject(rpcResult) ? rpcResult.restored : {},
      logo_uploaded: logoResult.uploaded,
      logo_warning: logoResult.warning ?? null,
    });
  } catch (err) {
    if (err instanceof BackupError) {
      return jsonError(err.message, 400);
    }
    console.error("master-restore-backup error:", err);
    return jsonError("Error interno");
  }
});
