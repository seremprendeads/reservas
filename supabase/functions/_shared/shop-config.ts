type JsonObject = Record<string, unknown>;

const MAX_CONFIG_BYTES = 64 * 1024;
const MAX_DEPTH = 6;
const MAX_ARRAY_ITEMS = 100;
const MAX_STRING = 2000;
const MAX_URL = 600;
const MAX_OBJECT_KEYS = 100;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

class ConfigError extends Error {}

function fail(message: string): never {
  throw new ConfigError(message);
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function has(object: JsonObject, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function stringValue(value: unknown, field: string, max = MAX_STRING): string {
  if (typeof value !== "string" || value.length > max) fail(`Campo inválido: ${field}`);
  return value;
}

function boolValue(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") fail(`Campo inválido: ${field}`);
  return value;
}

function numberValue(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    fail(`Campo inválido: ${field}`);
  }
  return value;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function isSafeUrl(value: string): boolean {
  if (hasControlChars(value) || value.includes("\\")) return false;
  return /^(?:https?:\/\/|\/|#)/i.test(value);
}

function urlValue(value: unknown, field: string, nullable = false): string | null {
  if (value === null) {
    if (nullable) return null;
    fail(`Campo inválido: ${field}`);
  }
  if (typeof value !== "string" || value.length > MAX_URL) fail(`Campo inválido: ${field}`);
  if (value === "") return nullable ? null : "";
  if (!isSafeUrl(value)) fail(`Campo inválido: ${field}`);
  return value;
}

function colorValue(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 64) fail(`Campo inválido: ${field}`);
  const color = value.trim();
  const hex = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const functional = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9a-zA-Z.%,\s/+-]+\s*\)$/;
  const named = /^[a-zA-Z]{3,24}$/;
  if (!hex.test(color) && !functional.test(color) && !named.test(color)) {
    fail(`Campo inválido: ${field}`);
  }
  return color;
}

function dateValue(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) fail(`Campo inválido: ${field}`);
  if (value === "") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) fail(`Campo inválido: ${field}`);
  return date.toISOString();
}

function genericValue(value: unknown, depth: number, key: string): unknown {
  if (depth > MAX_DEPTH) fail("Configuración demasiado profunda");
  if (value === null) return null;
  if (typeof value === "string") {
    if (value.length > MAX_STRING) fail("Configuración demasiado grande");
    if ((key === "url" || key.endsWith("_url")) && value !== "" && !isSafeUrl(value)) {
      fail(`Campo inválido: ${key}`);
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail(`Campo inválido: ${key}`);
    return value;
  }
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) fail("Configuración demasiado grande");
    return value.map((item) => genericValue(item, depth + 1, key));
  }
  if (isObject(value)) {
    const entries = Object.entries(value);
    if (entries.length > MAX_OBJECT_KEYS) fail("Configuración demasiado grande");
    const result: JsonObject = {};
    for (const [childKey, childValue] of entries) {
      if (FORBIDDEN_KEYS.has(childKey)) continue;
      result[childKey] = genericValue(childValue, depth + 1, childKey);
    }
    return result;
  }
  fail(`Campo inválido: ${key}`);
}

function normalizeBanner(value: JsonObject): JsonObject {
  const result: JsonObject = {};
  if (has(value, "enabled")) result.enabled = boolValue(value.enabled, "banner.enabled");
  if (has(value, "text")) result.text = stringValue(value.text, "banner.text", 300);
  if (has(value, "button_text")) result.button_text = stringValue(value.button_text, "banner.button_text", 80);
  if (has(value, "button_url")) result.button_url = urlValue(value.button_url, "banner.button_url");
  if (has(value, "end_date")) result.end_date = dateValue(value.end_date, "banner.end_date");
  if (has(value, "gradient_from")) result.gradient_from = colorValue(value.gradient_from, "banner.gradient_from");
  if (has(value, "gradient_to")) result.gradient_to = colorValue(value.gradient_to, "banner.gradient_to");
  if (has(value, "text_color")) result.text_color = colorValue(value.text_color, "banner.text_color");
  return result;
}

function normalizePopup(value: JsonObject): JsonObject {
  const result: JsonObject = {};
  if (has(value, "enabled")) result.enabled = boolValue(value.enabled, "popup.enabled");
  if (has(value, "title")) result.title = stringValue(value.title, "popup.title", 200);
  if (has(value, "subtitle")) result.subtitle = stringValue(value.subtitle, "popup.subtitle", 300);
  if (has(value, "description")) result.description = stringValue(value.description, "popup.description", 1000);
  if (has(value, "button_text")) result.button_text = stringValue(value.button_text, "popup.button_text", 80);
  if (has(value, "button_url")) result.button_url = urlValue(value.button_url, "popup.button_url");
  if (has(value, "image_url")) result.image_url = urlValue(value.image_url, "popup.image_url", true);
  if (has(value, "overlay_color")) result.overlay_color = colorValue(value.overlay_color, "popup.overlay_color");
  if (has(value, "overlay_opacity")) {
    result.overlay_opacity = numberValue(value.overlay_opacity, "popup.overlay_opacity", 0, 100);
  }
  return result;
}

function normalizeSocialEntries(value: unknown): JsonObject[] {
  if (!Array.isArray(value) || value.length > 50) fail("Campo inválido: social.entries");
  return value.map((entry, index) => {
    if (!isObject(entry)) fail(`Campo inválido: social.entries[${index}]`);
    const result: JsonObject = {};
    for (const key of ["id", "name", "product", "location", "time_ago"]) {
      if (has(entry, key)) result[key] = stringValue(entry[key], `social.entries[${index}].${key}`, 200);
    }
    return result;
  });
}

function normalizeSocial(value: JsonObject): JsonObject {
  const result: JsonObject = {};
  if (has(value, "enabled")) result.enabled = boolValue(value.enabled, "social.enabled");
  if (has(value, "entries")) result.entries = normalizeSocialEntries(value.entries);
  if (has(value, "interval_seconds")) {
    result.interval_seconds = numberValue(value.interval_seconds, "social.interval_seconds", 1, 3600);
  }
  return result;
}

function normalizeGeneral(value: JsonObject): JsonObject {
  const result: JsonObject = {};
  if (has(value, "show_in_booking")) {
    result.show_in_booking = boolValue(value.show_in_booking, "general.show_in_booking");
  }
  return result;
}

function normalizeColors(value: JsonObject): JsonObject {
  const result: JsonObject = {};
  for (const key of ["primary", "primary_hover", "primary_light", "background", "card_bg", "text", "text_muted", "border"]) {
    if (has(value, key)) result[key] = colorValue(value[key], `colors.${key}`);
  }
  return result;
}

export type ShopConfigResult =
  | { ok: true; value: JsonObject | null }
  | { ok: false; error: string };

export function normalizarShopConfig(raw: unknown): ShopConfigResult {
  try {
    if (raw === null || raw === undefined) return { ok: true, value: null };
    if (!isObject(raw)) fail("Configuración de la tienda inválida");

    const result: JsonObject = {};
    for (const [key, value] of Object.entries(raw)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (key === "banner" || key === "popup" || key === "social" || key === "general" || key === "colors") {
        if (value === null) {
          result[key] = null;
        } else if (!isObject(value)) {
          fail(`Configuración inválida: ${key}`);
        } else if (key === "banner") {
          result[key] = normalizeBanner(value);
        } else if (key === "popup") {
          result[key] = normalizePopup(value);
        } else if (key === "social") {
          result[key] = normalizeSocial(value);
        } else if (key === "general") {
          result[key] = normalizeGeneral(value);
        } else {
          result[key] = normalizeColors(value);
        }
      } else {
        result[key] = genericValue(value, 0, key);
      }
    }

    const serialized = JSON.stringify(result);
    if (new TextEncoder().encode(serialized).length > MAX_CONFIG_BYTES) {
      fail("Configuración de la tienda demasiado grande");
    }

    return { ok: true, value: result };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof ConfigError ? error.message : "Configuración de la tienda inválida",
    };
  }
}
