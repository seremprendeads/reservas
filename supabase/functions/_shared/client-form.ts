/**
 * Validación server-side del "Formulario para generar la web con IA".
 *
 * El formulario es un borrador libre que antes solo vivía en localStorage.
 * Ahora se guarda por negocio y viaja en los backups, así que acotamos
 * tamaño, profundidad, cantidad de claves y caracteres de control.
 */

const MAX_DEPTH = 8;
const MAX_ARRAY_ITEMS = 60;
const MAX_OBJECT_KEYS = 200;
const MAX_STRING_LENGTH = 10_000;
const MAX_SOURCE_BYTES = 512 * 1024;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const KEY_RE = /^[a-zA-Z0-9_]{1,64}$/;

type Obj = Record<string, unknown>;

function isPlainObject(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) continue;
    out += char;
    if (out.length >= MAX_STRING_LENGTH) break;
  }
  return out;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return undefined;
  if (value === null) return null;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") return cleanString(value);

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (isPlainObject(value)) {
    const out: Obj = {};
    let count = 0;
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key) || !KEY_RE.test(key)) continue;
      if (count >= MAX_OBJECT_KEYS) break;
      const sanitized = sanitizeValue(value[key], depth + 1);
      if (sanitized !== undefined) {
        out[key] = sanitized;
        count += 1;
      }
    }
    return out;
  }

  return undefined;
}

export function sanitizeClientForm(raw: unknown): Obj | null {
  if (!isPlainObject(raw)) return null;
  try {
    if (new TextEncoder().encode(JSON.stringify(raw)).length > MAX_SOURCE_BYTES) return null;
  } catch {
    return null;
  }
  const sanitized = sanitizeValue(raw, 0);
  return isPlainObject(sanitized) ? sanitized : null;
}
