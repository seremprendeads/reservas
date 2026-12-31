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
// admin-backup
//
// Devuelve un backup JSON con todos los datos del negocio autenticado:
// configuracion, estilos/disenos (branding, landing, bio), servicios, reservas,
// productos, pedidos, promociones, equipo y archivos referenciados.
//
// El business_id sale siempre del JWT verificado, nunca del body. Se usa
// checkBioAccess porque el backup debe funcionar tambien en plan free.
// No se exportan secretos: contrasenas, tokens de pago ni credenciales.
// ============================================================================

type Supabase = ReturnType<typeof createServiceClient>;
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

const PAGE_SIZE = 1000;
const LIST_LIMIT = 100;
const MAX_ROWS_PER_TABLE = 100_000;
const STORAGE_BUCKETS = ["branding", "shop-images", "avatars"] as const;
const BACKUP_RATE_LIMIT = 10;
const BACKUP_RATE_WINDOW_MS = 10 * 60 * 1000;

function isMissingTableError(error: { code?: string; message?: string }): boolean {
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /could not find the table|relation .* does not exist/i.test(error.message ?? "");
}

async function fetchAll(
  supabase: Supabase,
  table: string,
  columns: string,
  // deno-lint-ignore no-explicit-any
  apply: (query: any) => any,
  orderBy: string | null,
  warnings: string[],
): Promise<Row[]> {
  const rows: Row[] = [];
  let from = 0;

  while (rows.length < MAX_ROWS_PER_TABLE) {
    let query = supabase
      .from(table)
      .select(columns)
      .range(from, from + PAGE_SIZE - 1);
    query = apply(query);
    if (orderBy) query = query.order(orderBy, { ascending: true });

    const { data, error } = await query;
    if (error) {
      if (isMissingTableError(error)) {
        warnings.push(`La tabla ${table} no existe en la base de datos; se omitio.`);
        return [];
      }
      throw new Error(`${table}: ${error.message}`);
    }

    const batch = (data ?? []) as Row[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  if (rows.length >= MAX_ROWS_PER_TABLE) {
    warnings.push(`La tabla ${table} supero el maximo de ${MAX_ROWS_PER_TABLE} filas y se trunco.`);
  }
  return rows;
}

async function listStorageFiles(
  supabase: Supabase,
  bucket: string,
  prefix: string,
  warnings: string[],
): Promise<Row[]> {
  const files: Row[] = [];
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  const publicBase = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;

  async function walk(folder: string, depth: number): Promise<void> {
    if (depth > 5) return;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase.storage
        .from(bucket)
        .list(folder, {
          limit: LIST_LIMIT,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
      if (error) {
        warnings.push(`No se pudo listar archivos de ${bucket}: ${error.message}`);
        break;
      }

      const items = (data ?? []) as Row[];
      for (const item of items) {
        const name = String(item.name ?? "");
        if (!name) continue;
        const fullPath = `${folder}/${name}`;
        if (item.id === null || item.id === undefined) {
          await walk(fullPath, depth + 1);
        } else {
          const encodedPath = fullPath.split("/").map(encodeURIComponent).join("/");
          files.push({
            bucket,
            path: fullPath,
            size: item.metadata?.size ?? null,
            mime_type: item.metadata?.mimetype ?? null,
            updated_at: item.updated_at ?? item.created_at ?? null,
            public_url: `${publicBase}${encodedPath}`,
          });
        }
      }

      if (items.length < LIST_LIMIT) break;
      offset += LIST_LIMIT;
    }
  }

  await walk(prefix, 0);
  return files;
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
      `backup:${auth.businessId}`,
      BACKUP_RATE_LIMIT,
      BACKUP_RATE_WINDOW_MS,
    );
    if (!rate.allowed) {
      return jsonError("Demasiadas descargas seguidas. Espera unos minutos.", 429);
    }

    const businessId = auth.businessId;
    const supabase = createServiceClient();
    const warnings: string[] = [];

    const [
      businessRows,
      brandingRows,
      legalRows,
      featureRows,
      serviceRows,
      availabilityRows,
      blockedRows,
      counterRows,
      settingsRows,
      bookingRows,
      waitingRows,
      bioProfileRows,
      landingRows,
      clientFormRows,
      categoryRows,
      productRows,
      orderRows,
      orderItemRows,
      inventoryRows,
      promotionRows,
      memberRows,
      adminRows,
      paymentRows,
    ] = await Promise.all([
      fetchAll(supabase, "businesses", "*", (q) => q.eq("id", businessId), null, warnings),
      fetchAll(supabase, "branding", "*", (q) => q.eq("business_id", businessId), null, warnings),
      fetchAll(supabase, "business_legal_info", "*", (q) => q.eq("business_id", businessId), null, warnings),
      fetchAll(supabase, "feature_flags", "*", (q) => q.eq("business_id", businessId), "feature_key", warnings),
      fetchAll(supabase, "services", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "availability_settings", "*", (q) => q.eq("business_id", businessId), "day_of_week", warnings),
      fetchAll(supabase, "blocked_dates", "*", (q) => q.eq("business_id", businessId), "date", warnings),
      fetchAll(supabase, "booking_counter", "*", (q) => q.eq("business_id", businessId), "year", warnings),
      fetchAll(supabase, "settings", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "bookings", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "waiting_list", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "bio_profiles", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "landing_pages", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(
        supabase,
        "landing_client_forms",
        "business_id, data, updated_at",
        (q) => q.eq("business_id", businessId),
        null,
        warnings,
      ),
      fetchAll(supabase, "shop_categories", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "shop_products", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "shop_orders", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "shop_order_items", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "inventory_movements", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "promotions", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(supabase, "business_members", "*", (q) => q.eq("business_id", businessId), "id", warnings),
      fetchAll(
        supabase,
        "admin_users",
        "id, email, name, avatar_url, business_id, created_at",
        (q) => q.eq("business_id", businessId),
        "id",
        warnings,
      ),
      fetchAll(
        supabase,
        "payment_providers",
        "id, business_id, provider, public_key, status, last_tested_at, created_at, updated_at",
        (q) => q.eq("business_id", businessId),
        "id",
        warnings,
      ),
    ]);

    const bioProfileIds = bioProfileRows
      .map((profile) => String(profile.id ?? ""))
      .filter(Boolean);

    const bioLinks = bioProfileIds.length > 0
      ? await fetchAll(
        supabase,
        "bio_links",
        "*",
        (q) => q.in("profile_id", bioProfileIds),
        "id",
        warnings,
      )
      : [];
    const bioStats = bioProfileIds.length > 0
      ? await fetchAll(
        supabase,
        "bio_stats",
        "*",
        (q) => q.in("profile_id", bioProfileIds),
        "id",
        warnings,
      )
      : [];

    const files: Record<string, Row[]> = {};
    for (const bucket of STORAGE_BUCKETS) {
      files[bucket] = await listStorageFiles(
        supabase,
        bucket,
        businessId,
        warnings,
      );
    }

    const backup = {
      format: "bioweblink-backup",
      format_version: 1,
      app: "bioweblink",
      exported_at: new Date().toISOString(),
      exported_by: {
        email: auth.admin.email,
        name: auth.admin.name,
      },
      business_id: businessId,
      warnings,
      data: {
        business: businessRows[0] ?? null,
        branding: brandingRows[0] ?? null,
        legal_info: legalRows[0] ?? null,
        feature_flags: featureRows,
        services: serviceRows,
        availability_settings: availabilityRows,
        blocked_dates: blockedRows,
        booking_counter: counterRows,
        settings: settingsRows,
        bookings: bookingRows,
        waiting_list: waitingRows,
        bio: {
          profiles: bioProfileRows,
          links: bioLinks,
          stats: bioStats,
        },
        landing_pages: landingRows,
        client_form: clientFormRows[0]?.data ?? null,
        shop: {
          categories: categoryRows,
          products: productRows,
          orders: orderRows,
          order_items: orderItemRows,
          inventory_movements: inventoryRows,
        },
        promotions: promotionRows,
        team: {
          members: memberRows,
          admins: adminRows,
        },
        payment_providers: paymentRows,
      },
      files,
    };

    return jsonSuccess({ success: true, backup });
  } catch (err) {
    console.error("admin-backup error:", err);
    return jsonError("No se pudo generar el backup");
  }
});
