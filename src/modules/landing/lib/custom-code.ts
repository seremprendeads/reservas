export const MAX_CUSTOM_CSS_LENGTH = 20_000;
export const MAX_CUSTOM_CLASS_LENGTH = 200;
export const MAX_STYLESHEET_URL_LENGTH = 2_048;

const UNSAFE_CSS_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /@import\b/i, label: '@import' },
  { pattern: /@charset\b/i, label: '@charset' },
  { pattern: /@namespace\b/i, label: '@namespace' },
  { pattern: /expression\s*\(/i, label: 'expression()' },
  { pattern: /javascript\s*:/i, label: 'javascript:' },
  { pattern: /vbscript\s*:/i, label: 'vbscript:' },
  { pattern: /data\s*:/i, label: 'data:' },
  { pattern: /url\s*\(/i, label: 'url()' },
  { pattern: /(?:-moz-binding|behavior)\s*:/i, label: 'behavior' },
  { pattern: /(?:image-set|cross-fade|element|src)\s*\(/i, label: 'funciones externas' },
  { pattern: /\\/, label: 'secuencias de escape' },
  { pattern: /</, label: 'etiquetas HTML' },
];

const CLASS_TOKEN_RE = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;

function normalizeCss(value: string): string {
  const normalized = value.replace(/\r\n?/g, '\n');
  let out = '';
  for (const char of normalized) {
    const code = char.charCodeAt(0);
    if (code === 9 || code === 10 || (code >= 32 && code !== 127)) out += char;
  }
  return out;
}

function hasWhitespaceOrControl(value: string): boolean {
  if (/\s/.test(value)) return true;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '');
}

export function getCustomCssIssue(raw: string): string | null {
  if (!raw || !raw.trim()) return null;
  if (raw.length > MAX_CUSTOM_CSS_LENGTH) {
    return `El CSS supera el máximo de ${MAX_CUSTOM_CSS_LENGTH} caracteres.`;
  }
  const css = stripCssComments(normalizeCss(raw));
  for (const { pattern, label } of UNSAFE_CSS_PATTERNS) {
    if (pattern.test(css)) return `El CSS contiene ${label} y no se puede aplicar.`;
  }
  return null;
}

export function sanitizeCustomCss(raw: string | null | undefined): string {
  if (!raw) return '';
  if (getCustomCssIssue(raw)) return '';
  return stripCssComments(normalizeCss(raw)).trim();
}

export function sanitizeCssClassList(raw: string | null | undefined): string {
  if (!raw || raw.length > MAX_CUSTOM_CLASS_LENGTH) return '';
  const tokens = raw.trim().split(/\s+/).filter(Boolean);
  const safe: string[] = [];
  for (const token of tokens) {
    if (CLASS_TOKEN_RE.test(token) && !safe.includes(token)) safe.push(token);
  }
  const joined = safe.join(' ');
  return joined.length <= MAX_CUSTOM_CLASS_LENGTH ? joined : '';
}

export function getCssClassIssue(raw: string): string | null {
  if (!raw || !raw.trim()) return null;
  if (raw.length > MAX_CUSTOM_CLASS_LENGTH) {
    return `Las clases superan el máximo de ${MAX_CUSTOM_CLASS_LENGTH} caracteres.`;
  }
  const tokens = raw.trim().split(/\s+/).filter(Boolean);
  if (tokens.some(token => !CLASS_TOKEN_RE.test(token))) {
    return 'Usá solo letras, números, guiones y guion bajo en cada clase.';
  }
  return null;
}

export function getStylesheetUrlIssue(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.length > MAX_STYLESHEET_URL_LENGTH) {
    return `La URL supera el máximo de ${MAX_STYLESHEET_URL_LENGTH} caracteres.`;
  }
  if (hasWhitespaceOrControl(value)) return 'La URL no puede tener espacios ni caracteres de control.';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return 'La URL debe usar https://';
    if (url.username || url.password) return 'La URL no puede incluir usuario ni contraseña.';
  } catch {
    return 'La URL no es válida.';
  }
  return null;
}

export function sanitizeStylesheetUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  if (getStylesheetUrlIssue(raw)) return '';
  return new URL(raw.trim()).toString();
}

function readAtRuleName(prelude: string): string {
  const match = /^@([a-z-]+)/i.exec(prelude);
  return match ? match[1].toLowerCase() : '';
}

function findBlockEnd(css: string, openIndex: number): number {
  let depth = 0;
  let quote = '';
  for (let i = openIndex; i < css.length; i += 1) {
    const ch = css[i];
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findRuleOpen(css: string, start: number): number {
  let quote = '';
  let parens = 0;
  let brackets = 0;
  for (let i = start; i < css.length; i += 1) {
    const ch = css[i];
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parens += 1;
    else if (ch === ')') parens = Math.max(0, parens - 1);
    else if (ch === '[') brackets += 1;
    else if (ch === ']') brackets = Math.max(0, brackets - 1);
    else if (ch === '{' && parens === 0 && brackets === 0) return i;
  }
  return -1;
}

function splitSelectorList(selector: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let quote = '';
  let parens = 0;
  let brackets = 0;
  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i];
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parens += 1;
    else if (ch === ')') parens = Math.max(0, parens - 1);
    else if (ch === '[') brackets += 1;
    else if (ch === ']') brackets = Math.max(0, brackets - 1);
    else if (ch === ',' && parens === 0 && brackets === 0) {
      parts.push(selector.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts;
}

function scopeSelector(selector: string, scope: string): string {
  const value = selector.trim();
  if (!value) return '';
  if (value === ':root' || value === 'html' || value === 'body') return scope;
  if (value.startsWith(scope)) return value;
  const rootReplaced = value.replace(/^(?::root|html|body)(?=[\s>+~.#:[])/i, scope);
  if (rootReplaced !== value) return rootReplaced;
  return `${scope} ${value}`;
}

function scopeRules(css: string, scope: string): string {
  let out = '';
  let i = 0;

  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) {
      out += css[i];
      i += 1;
    }
    if (i >= css.length) break;

    if (css[i] === '@') {
      let j = i;
      let quote = '';
      while (j < css.length) {
        const ch = css[j];
        if (quote) {
          if (ch === quote) quote = '';
          j += 1;
          continue;
        }
        if (ch === '"' || ch === "'") {
          quote = ch;
          j += 1;
          continue;
        }
        if (ch === ';' || ch === '{') break;
        j += 1;
      }
      if (j >= css.length) break;
      if (css[j] === ';') {
        out += css.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      const end = findBlockEnd(css, j);
      if (end === -1) break;
      const prelude = css.slice(i, j).trim();
      const inner = css.slice(j + 1, end);
      const atName = readAtRuleName(prelude);
      out += `${prelude} {`;
      if (['media', 'supports', 'layer', 'container', 'scope'].includes(atName)) {
        out += scopeRules(inner, scope);
      } else {
        out += inner;
      }
      out += '}';
      i = end + 1;
      continue;
    }

    const open = findRuleOpen(css, i);
    if (open === -1) break;
    const end = findBlockEnd(css, open);
    if (end === -1) break;
    const selector = css.slice(i, open).trim();
    const body = css.slice(open + 1, end);
    const scoped = splitSelectorList(selector)
      .map(part => scopeSelector(part, scope))
      .filter(Boolean)
      .join(', ');
    if (scoped) out += `${scoped} {${body}}`;
    i = end + 1;
  }

  return out;
}

export function buildScopedCustomCss(raw: string | null | undefined, scope = '[data-landing-root]'): string {
  const css = sanitizeCustomCss(raw);
  if (!css) return '';
  return scopeRules(css, scope);
}
