/**
 * Saneo de enlaces en tiempo de render.
 *
 * La validación de plantillas ya bloquea protocolos peligrosos al importar,
 * pero esto es una segunda barrera: aunque un valor llegue por edición manual
 * o por una fila vieja de la base, nunca se convierte en un href ejecutable.
 */

const LINK_PROTOCOLS = /^(?:https?|mailto|tel):/i;
const DANGEROUS_PROTOCOL = /^(?:javascript|data|vbscript|file|blob|about):/i;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

export function safeHref(value: string | null | undefined, fallback = '#'): string {
  const v = (value || '').trim();
  if (!v) return fallback;
  if (DANGEROUS_PROTOCOL.test(v)) return fallback;
  if (/^#(?:[A-Za-z0-9_-]+)?$/.test(v)) return v;
  if (/^\/[^/\s]/.test(v)) return v;
  if (LINK_PROTOCOLS.test(v) && !hasControlChars(v)) return v;
  return fallback;
}

export function safeIframeSrc(value: string | null | undefined): string {
  const v = (value || '').trim();
  if (!v) return '';
  if (DANGEROUS_PROTOCOL.test(v)) return '';
  if (hasControlChars(v)) return '';
  if (!/^https?:\/\//i.test(v)) return '';
  return v;
}
