import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateToken,
  createServiceClient,
  jsonSuccess,
  jsonError,
  jsonUnauthorized,
  jsonAccessDenied,
  checkBusinessAccess,
  checkRateLimit,
  corsHeaders,
} from "../_shared/auth.ts";

// ============================================================================
// admin-manage-domain
//
// ETAPA 1: alta y verificacion del dominio propio de cada negocio.
//
// SEGURIDAD:
//   - El business_id sale SIEMPRE de authenticateToken(); el cliente no lo manda.
//   - checkBusinessAccess() bloquea cuentas suspendidas y el plan gratuito
//     vencido. No se exige un modulo puntual: cualquier plan pago o trial
//     activo puede gestionar su dominio.
//   - El token de Vercel vive como secreto de Supabase y nunca se devuelve.
//   - La tabla custom_domains tiene RLS sin politicas publicas: solo esta
//     funcion con service_role la lee/escribe.
//   - Un dominio solo queda status='verified' cuando Vercel confirma propiedad
//     de apex y www Y la configuracion DNS no figura como misconfigured.
//   - El dominio se normaliza a la forma base (minusculas, sin protocolo, sin
//     ruta, sin www). Se bloquean dominios de la plataforma y de Vercel.
//
// SECRETOS:
//   VERCEL_API_TOKEN      (obligatorio)
//   VERCEL_PROJECT_ID     (o VERCEL_PROJECT_NAME / VERCEL_PROJECT)
//   VERCEL_TEAM_ID        (opcional, si el proyecto esta en un equipo)
//
// ACCIONES:
//   get     devuelve el dominio del negocio, si existe
//   add     agrega dominio base + www al proyecto de Vercel y guarda registros
//   verify  reintenta verificacion y actualiza el estado / registros DNS
//   remove  desasocia base + www de Vercel y elimina la fila
//
// NO HACE TODAVIA: enrutar el dominio propio en la app (/, /bio, /reservas,
// /tienda sin slug). Eso corresponde a la etapa siguiente.
// ============================================================================

interface Payload {
  action?: string;
  domain?: unknown;
}

interface DnsRecord {
  type: string;
  name: string;
  value: string;
}

interface VerificationChallenge {
  type?: string;
  domain?: string;
  value?: string;
  reason?: string;
}

interface VercelProjectDomain {
  name: string;
  verified: boolean;
  verification?: VerificationChallenge[] | null;
}

interface VercelDomainConfig {
  misconfigured: boolean;
  configuredBy?: string | null;
  recommendedIPv4?: { rank?: number; value?: string[] }[];
  recommendedCNAME?: { rank?: number; value?: string }[];
}

interface VercelConfig {
  token: string;
  project: string;
  teamId: string;
}

type VercelFailure = { ok: false; status: number; code: string; message: string };
type VercelResult<T> = { ok: true; data: T } | VercelFailure;

interface DomainState {
  status: "pending" | "verified" | "error";
  dns_records: DnsRecord[];
  challenges: DnsRecord[];
  last_error: string | null;
  verified_at: string | null;
}

const FALLBACK_IPV4 = "216.198.79.1";
const FALLBACK_CNAME = "cname.vercel-dns.com";

const BLOCKED_DOMAIN_SUFFIXES = [
  "bioweblink.com",
  "bioweblink.app",
  "vercel.app",
  "vercel.com",
  "vercel-dns.com",
  "vercel-dns-0.com",
  "vercel-dns-017.com",
  "now.sh",
  "supabase.co",
  "supabase.com",
  "supabase.in",
  "localhost",
  "local",
];

function getVercelConfig(): VercelConfig | null {
  const token = (Deno.env.get("VERCEL_API_TOKEN") || "").trim();
  const project = (
    Deno.env.get("VERCEL_PROJECT_ID") ||
    Deno.env.get("VERCEL_PROJECT_NAME") ||
    Deno.env.get("VERCEL_PROJECT") ||
    ""
  ).trim();
  const teamId = (Deno.env.get("VERCEL_TEAM_ID") || "").trim();
  if (!token || !project) return null;
  return { token, project, teamId };
}

function vercelConfigMissingError() {
  return jsonError(
    "El alta de dominios todavía no está configurada. Falta cargar VERCEL_API_TOKEN y VERCEL_PROJECT_ID en los secretos de Supabase.",
    503,
  );
}

function normalizeDomainInput(raw: unknown): { ok: true; domain: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Ingresá un dominio válido, por ejemplo tudominio.com" };
  }

  const value = raw.trim().toLowerCase();
  if (!value) return { ok: false, error: "Ingresá un dominio válido, por ejemplo tudominio.com" };
  if (value.length > 300 || /\s/.test(value)) {
    return { ok: false, error: "El dominio tiene caracteres inválidos." };
  }

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: "No pudimos interpretar el dominio. Escribilo así: tudominio.com" };
  }

  if (url.username || url.password) {
    return { ok: false, error: "Ingresá solo el dominio, sin usuario ni contraseña." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Ingresá un dominio válido, por ejemplo tudominio.com" };
  }
  if (url.port) {
    return { ok: false, error: "Ingresá solo el dominio, sin puerto ni ruta." };
  }

  let hostname = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (hostname.startsWith("www.")) hostname = hostname.slice(4);

  if (!hostname || hostname.length < 4 || hostname.length > 253 || hostname.includes("..")) {
    return { ok: false, error: "El dominio no es válido. Revisá que tenga extensión, por ejemplo .com" };
  }

  if (/^[0-9.]+$/.test(hostname) || hostname.includes(":")) {
    return { ok: false, error: "Ingresá un nombre de dominio, no una dirección IP." };
  }

  const labels = hostname.split(".");
  if (labels.length < 2) {
    return { ok: false, error: "Falta la extensión del dominio, por ejemplo .com" };
  }

  for (const label of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
      return { ok: false, error: "El dominio contiene una parte inválida. Usá solo letras, números y guiones." };
    }
  }

  const tld = labels[labels.length - 1];
  if (tld.length < 2 || /^[0-9]+$/.test(tld)) {
    return { ok: false, error: "La extensión del dominio no es válida." };
  }

  for (const suffix of BLOCKED_DOMAIN_SUFFIXES) {
    if (hostname === suffix || hostname.endsWith(`.${suffix}`)) {
      return { ok: false, error: "No podés usar un dominio de la plataforma o de prueba. Usá el dominio que compraste." };
    }
  }

  return { ok: true, domain: hostname };
}

async function vercelRequest<T>(
  cfg: VercelConfig,
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<VercelResult<T>> {
  try {
    const url = new URL(`https://api.vercel.com${path}`);
    if (cfg.teamId) url.searchParams.set("teamId", cfg.teamId);

    const res = await fetch(url.toString(), {
      method,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const text = await res.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (!res.ok) {
      const err = (payload || {}) as { error?: { code?: string; message?: string }; message?: string };
      return {
        ok: false,
        status: res.status,
        code: err.error?.code || "",
        message: err.error?.message || err.message || `Vercel respondió con estado ${res.status}`,
      };
    }

    return { ok: true, data: payload as T };
  } catch (err) {
    console.error("admin-manage-domain Vercel request error:", err);
    return { ok: false, status: 502, code: "network_error", message: "No se pudo conectar con Vercel" };
  }
}

function projectDomainPath(cfg: VercelConfig, name: string) {
  return `/v9/projects/${encodeURIComponent(cfg.project)}/domains/${encodeURIComponent(name)}`;
}

function friendlyVercelError(result: VercelFailure, context: "add" | "verify" | "remove" | "status"): string {
  if (result.status === 401) {
    return "Vercel rechazó las credenciales. Revisá que VERCEL_API_TOKEN sea un token válido.";
  }
  if (result.status === 403) {
    return context === "add"
      ? "Vercel no permite agregar ese dominio: puede estar en uso en otra cuenta o el token no tiene permisos sobre el proyecto."
      : "El token de Vercel no tiene permisos suficientes sobre este dominio o proyecto.";
  }
  if (result.status === 409 || result.code === "domain_already_in_use" || result.code === "domain_already_assigned") {
    return "Ese dominio ya está asociado a otro proyecto o cuenta de Vercel.";
  }
  if (result.status === 429) {
    return "Vercel limitó las solicitudes por ahora. Esperá unos minutos y reintentá.";
  }
  if (result.status === 400) {
    return `Vercel no aceptó el dominio: ${result.message}`;
  }
  return `No se pudo completar la operación con Vercel: ${result.message}`;
}

async function addProjectDomain(
  cfg: VercelConfig,
  name: string,
  redirect?: string,
): Promise<{ ok: true; data: VercelProjectDomain; created: boolean } | { ok: false; status: number; message: string }> {
  const path = `/v10/projects/${encodeURIComponent(cfg.project)}/domains`;
  const result = await vercelRequest<VercelProjectDomain>(
    cfg,
    "POST",
    path,
    redirect ? { name, redirect, redirectStatusCode: 301 } : { name },
  );

  if (result.ok) return { ok: true, data: result.data, created: true };

  // Si ya estaba asociado a este mismo proyecto (por ejemplo tras un fallo
  // previo), seguimos con el estado actual en lugar de fallar con 409.
  if (result.status === 409) {
    const existing = await vercelRequest<VercelProjectDomain>(cfg, "GET", projectDomainPath(cfg, name));
    if (existing.ok) return { ok: true, data: existing.data, created: false };
  }

  return {
    ok: false,
    status: result.status === 409 ? 409 : 502,
    message: friendlyVercelError(result, "add"),
  };
}

function getProjectDomain(cfg: VercelConfig, name: string) {
  return vercelRequest<VercelProjectDomain>(cfg, "GET", projectDomainPath(cfg, name));
}

function verifyProjectDomain(cfg: VercelConfig, name: string) {
  return vercelRequest<VercelProjectDomain>(cfg, "POST", `${projectDomainPath(cfg, name)}/verify`);
}

function removeProjectDomain(cfg: VercelConfig, name: string) {
  return vercelRequest<unknown>(cfg, "DELETE", projectDomainPath(cfg, name));
}

function getDomainConfig(cfg: VercelConfig, name: string) {
  return vercelRequest<VercelDomainConfig>(
    cfg,
    "GET",
    `/v6/domains/${encodeURIComponent(name)}/config?projectIdOrName=${encodeURIComponent(cfg.project)}`,
  );
}

function bestRank<T extends { rank?: number }>(items: T[] | undefined): T | undefined {
  return [...(items || [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))[0];
}

function fallbackDnsRecords(): DnsRecord[] {
  return [
    { type: "A", name: "@", value: FALLBACK_IPV4 },
    { type: "CNAME", name: "www", value: FALLBACK_CNAME },
  ];
}

function buildDnsRecords(apexConfig: VercelDomainConfig | null, wwwConfig: VercelDomainConfig | null): DnsRecord[] {
  const records: DnsRecord[] = [];
  const seen = new Set<string>();

  const addRecord = (record: DnsRecord) => {
    const key = `${record.type}|${record.name}|${record.value}`;
    if (seen.has(key)) return;
    seen.add(key);
    records.push(record);
  };

  const ipv4 = bestRank(apexConfig?.recommendedIPv4)?.value;
  if (Array.isArray(ipv4)) {
    for (const ip of ipv4) {
      if (typeof ip === "string" && ip.trim()) addRecord({ type: "A", name: "@", value: ip.trim() });
    }
  }
  if (!records.some(record => record.type === "A")) {
    addRecord({ type: "A", name: "@", value: FALLBACK_IPV4 });
  }

  const cname =
    bestRank(wwwConfig?.recommendedCNAME)?.value ||
    bestRank(apexConfig?.recommendedCNAME)?.value ||
    FALLBACK_CNAME;
  addRecord({ type: "CNAME", name: "www", value: String(cname).trim() });

  return records;
}

function collectChallenges(domains: VercelProjectDomain[]): DnsRecord[] {
  const seen = new Set<string>();
  const out: DnsRecord[] = [];
  for (const domain of domains) {
    for (const challenge of domain.verification || []) {
      const type = String(challenge.type || "").trim().toUpperCase();
      const name = String(challenge.domain || "").trim();
      const value = String(challenge.value || "").trim();
      if (!type || !name || !value) continue;
      const key = `${type}|${name}|${value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ type, name, value });
    }
  }
  return out;
}

async function inspectDomainState(cfg: VercelConfig, base: string, attemptVerify: boolean): Promise<DomainState> {
  const www = `www.${base}`;

  if (attemptVerify) {
    // Si todavia no hay TXT/DNS, verify devuelve error; no es fatal: abajo
    // se refresca el estado real y se explica que falta.
    for (const name of [www, base]) {
      const result = await verifyProjectDomain(cfg, name);
      if (!result.ok) {
        console.log(`admin-manage-domain verify ${name}: ${result.status} ${result.code} ${result.message}`);
      }
    }
  }

  const [apexRes, wwwRes] = await Promise.all([
    getProjectDomain(cfg, base),
    getProjectDomain(cfg, www),
  ]);

  if (!apexRes.ok || !wwwRes.ok) {
    const failure = !apexRes.ok ? apexRes : (wwwRes as VercelFailure);
    console.error("admin-manage-domain project domain lookup failed:", failure.status, failure.code, failure.message);
    return {
      status: "error",
      dns_records: fallbackDnsRecords(),
      challenges: [],
      last_error: failure.status === 404
        ? "El dominio no está asociado al proyecto de Vercel. Eliminalo y agregalo de nuevo."
        : friendlyVercelError(failure, "status"),
      verified_at: null,
    };
  }

  const [apexCfgRes, wwwCfgRes] = await Promise.all([
    getDomainConfig(cfg, base),
    getDomainConfig(cfg, www),
  ]);

  const apexConfig = apexCfgRes.ok ? apexCfgRes.data : null;
  const wwwConfig = wwwCfgRes.ok ? wwwCfgRes.data : null;
  const configOk = apexCfgRes.ok && wwwCfgRes.ok;

  const dnsRecords = buildDnsRecords(apexConfig, wwwConfig);
  const challenges = collectChallenges([apexRes.data, wwwRes.data]);
  const verified = apexRes.data.verified === true && wwwRes.data.verified === true;
  const configured = configOk && apexConfig?.misconfigured === false && wwwConfig?.misconfigured === false;

  if (verified && configured) {
    return {
      status: "verified",
      dns_records: dnsRecords,
      challenges,
      last_error: null,
      verified_at: new Date().toISOString(),
    };
  }

  let lastError: string | null = null;
  if (!verified) {
    lastError = challenges.length > 0
      ? "Falta verificar la propiedad del dominio: agregá el registro TXT indicado y volvé a intentar."
      : "El dominio todavía no figura como verificado en Vercel. Reintentá en unos minutos.";
  } else if (!configOk) {
    console.error("admin-manage-domain config lookup failed:", apexCfgRes, wwwCfgRes);
    lastError = "No se pudo consultar la configuración DNS en Vercel. Reintentá en unos minutos.";
  } else {
    lastError = "Los registros DNS todavía no están configurados o no terminaron de propagarse.";
  }

  return {
    status: "pending",
    dns_records: dnsRecords,
    challenges,
    last_error: lastError,
    verified_at: null,
  };
}

async function cleanupDomains(cfg: VercelConfig, names: string[]) {
  for (const name of names) {
    const result = await removeProjectDomain(cfg, name);
    if (!result.ok && result.status !== 404) {
      console.error(`admin-manage-domain cleanup ${name} failed:`, result.status, result.code, result.message);
    }
  }
}

function serializeDomain(row: Record<string, unknown>) {
  const domain = String(row.domain || "");
  return {
    id: row.id,
    domain,
    url: `https://www.${domain}`,
    status: row.status,
    dns_records: Array.isArray(row.dns_records) ? row.dns_records : [],
    challenges: Array.isArray(row.challenges) ? row.challenges : [],
    last_error: typeof row.last_error === "string" ? row.last_error : null,
    verified_at: row.verified_at ?? null,
    created_at: row.created_at ?? null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonError("Método no permitido", 405);
  }

  try {
    const auth = await authenticateToken(req);
    if ("error" in auth) return jsonUnauthorized();

    const businessId = auth.businessId;

    const access = await checkBusinessAccess(businessId);
    if (!access.allowed) {
      return jsonAccessDenied(access.message, access.reason);
    }

    const rateLimit = checkRateLimit(`admin-manage-domain:${businessId}`, 30, 10 * 60 * 1000);
    if (!rateLimit.allowed) {
      return jsonError("Demasiados intentos. Esperá unos minutos y volvé a probar.", 429);
    }

    let body: Payload = {};
    try {
      body = (await req.json()) as Payload;
    } catch {
      return jsonError("Cuerpo inválido", 400);
    }

    const action = String(body.action || "get");
    const supabase = createServiceClient();

    if (action === "get") {
      const { data, error } = await supabase
        .from("custom_domains")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle();
      if (error) throw error;
      return jsonSuccess({ success: true, domain: data ? serializeDomain(data) : null });
    }

    if (action === "add") {
      const normalized = normalizeDomainInput(body.domain);
      if (!normalized.ok) return jsonError(normalized.error, 400);

      const base = normalized.domain;
      const cfg = getVercelConfig();
      if (!cfg) return vercelConfigMissingError();

      const { data: existingByBusiness, error: existingBizError } = await supabase
        .from("custom_domains")
        .select("id")
        .eq("business_id", businessId)
        .maybeSingle();
      if (existingBizError) throw existingBizError;
      if (existingByBusiness) {
        return jsonError("Ya tenés un dominio registrado. Eliminalo antes de agregar otro.", 409);
      }

      const { data: taken, error: takenError } = await supabase
        .from("custom_domains")
        .select("id")
        .eq("domain", base)
        .maybeSingle();
      if (takenError) throw takenError;
      if (taken) {
        return jsonError("Ese dominio ya está registrado. Si es tuyo, contactá a soporte.", 409);
      }

      const www = `www.${base}`;

      // www queda como host principal y el apex redirige 301 hacia www.
      const wwwAdd = await addProjectDomain(cfg, www);
      if (!wwwAdd.ok) return jsonError(wwwAdd.message, wwwAdd.status);

      const createdDomains: string[] = [];
      if (wwwAdd.created) createdDomains.push(www);

      const apexAdd = await addProjectDomain(cfg, base, www);
      if (!apexAdd.ok) {
        await cleanupDomains(cfg, createdDomains);
        return jsonError(apexAdd.message, apexAdd.status);
      }
      if (apexAdd.created) createdDomains.push(base);

      const state = await inspectDomainState(cfg, base, false);
      const now = new Date().toISOString();

      const { data: inserted, error: insertError } = await supabase
        .from("custom_domains")
        .insert({
          business_id: businessId,
          domain: base,
          status: state.status,
          dns_records: state.dns_records,
          challenges: state.challenges,
          last_error: state.last_error,
          verified_at: state.verified_at,
          created_at: now,
          updated_at: now,
        })
        .select("*")
        .single();

      if (insertError) {
        if (insertError.code === "23505") {
          await cleanupDomains(cfg, createdDomains);
          return jsonError("Ese dominio o negocio ya tiene un dominio registrado.", 409);
        }
        await cleanupDomains(cfg, createdDomains);
        throw insertError;
      }

      return jsonSuccess({ success: true, domain: serializeDomain(inserted) });
    }

    if (action === "verify") {
      const { data: row, error: rowError } = await supabase
        .from("custom_domains")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle();
      if (rowError) throw rowError;
      if (!row) return jsonError("No tenés un dominio registrado.", 404);

      const cfg = getVercelConfig();
      if (!cfg) return vercelConfigMissingError();

      const state = await inspectDomainState(cfg, String(row.domain), true);
      const { data: updated, error: updateError } = await supabase
        .from("custom_domains")
        .update({
          status: state.status,
          dns_records: state.dns_records,
          challenges: state.challenges,
          last_error: state.last_error,
          verified_at: state.status === "verified" ? state.verified_at : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("business_id", businessId)
        .select("*")
        .maybeSingle();
      if (updateError) throw updateError;

      return jsonSuccess({ success: true, domain: updated ? serializeDomain(updated) : serializeDomain(row) });
    }

    if (action === "remove") {
      const { data: row, error: rowError } = await supabase
        .from("custom_domains")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle();
      if (rowError) throw rowError;
      if (!row) return jsonSuccess({ success: true, domain: null });

      const cfg = getVercelConfig();
      if (!cfg) return vercelConfigMissingError();

      const base = String(row.domain);
      const www = `www.${base}`;

      for (const name of [base, www]) {
        const result = await removeProjectDomain(cfg, name);
        if (!result.ok && result.status !== 404) {
          return jsonError(friendlyVercelError(result, "remove"), 502);
        }
      }

      const { error: deleteError } = await supabase
        .from("custom_domains")
        .delete()
        .eq("id", row.id)
        .eq("business_id", businessId);
      if (deleteError) throw deleteError;

      return jsonSuccess({ success: true, domain: null });
    }

    return jsonError("Acción inválida. Usá get, add, verify o remove.", 400);
  } catch (err) {
    console.error("admin-manage-domain error:", err);
    return jsonError("Error interno");
  }
});
