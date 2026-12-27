import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CUSTOM_CLASS_LENGTH,
  MAX_CUSTOM_CSS_LENGTH,
  buildScopedCustomCss,
  getCssClassIssue,
  getCustomCssIssue,
  getStylesheetUrlIssue,
  sanitizeCssClassList,
  sanitizeCustomCss,
  sanitizeStylesheetUrl,
} from '../src/modules/landing/lib/custom-code.ts';
import { sanitizeLandingContent } from '../supabase/functions/_shared/landing-security.ts';

test('acota los selectores personalizados al contenedor de la landing', () => {
  const css = buildScopedCustomCss(`
    .bg-cuadricula { background-color: #111111; }
    :root, body { --acento: red; }
    [data-landing-root] .ya-esta { color: blue; }
  `);

  assert.match(css, /\[data-landing-root\] \.bg-cuadricula\s*\{/);
  assert.match(css, /\[data-landing-root\], \[data-landing-root\]\s*\{/);
  assert.match(css, /\[data-landing-root\] \.ya-esta\s*\{/);
  assert.doesNotMatch(css, /\[data-landing-root\] \[data-landing-root\]/);
});

test('respeta reglas anidadas como @media y @keyframes', () => {
  const css = buildScopedCustomCss(`
    @media (min-width: 600px) {
      .bg-puntos { background-size: 22px 22px; }
    }
    @keyframes brillo {
      from { opacity: 0; }
      to { opacity: 1; }
    }
  `);

  assert.match(css, /@media \(min-width: 600px\)\s*\{\s*\[data-landing-root\] \.bg-puntos/);
  assert.match(css, /@keyframes brillo\s*\{\s*from\s*\{/);
  assert.doesNotMatch(css, /@keyframes brillo\s*\{\s*\[data-landing-root\]/);
});

test('rechaza CSS con directivas o funciones peligrosas', () => {
  const unsafe = [
    '@import url("https://evil.example/a.css");',
    '.x { background: url(https://evil.example/a.png); }',
    '.x { width: expression(alert(1)); }',
    '.x { background: javascript:alert(1); }',
    '.x { background: data:image/svg+xml,<svg/>; }',
    '.x { behavior: url(x.htc); }',
    '.x { background: image-set("a.png" 1x); }',
    '.x { color: red\\; }',
    '.x { content: "<img src=x>"; }',
    `.x { color: ${'a'.repeat(MAX_CUSTOM_CSS_LENGTH + 1)}; }`,
  ];

  for (const css of unsafe) {
    assert.ok(getCustomCssIssue(css), `debía rechazar: ${css.slice(0, 60)}`);
    assert.equal(sanitizeCustomCss(css), '');
    assert.equal(buildScopedCustomCss(css), '');
  }
});

test('permite CSS seguro y elimina comentarios', () => {
  const raw = '/* oculto */\n.bg-cuadricula { background-color: #111111; }';
  assert.equal(getCustomCssIssue(raw), null);
  assert.equal(sanitizeCustomCss(raw), '.bg-cuadricula { background-color: #111111; }');
});

test('valida y normaliza clases CSS', () => {
  assert.equal(getCssClassIssue('bg-cuadricula bg-puntos'), null);
  assert.equal(sanitizeCssClassList(' bg-cuadricula   bg-puntos bg-cuadricula '), 'bg-cuadricula bg-puntos');
  assert.ok(getCssClassIssue('bg-cuadricula; color: red'));
  assert.equal(sanitizeCssClassList('ok <script>'), 'ok');
  assert.ok(getCssClassIssue('a'.repeat(MAX_CUSTOM_CLASS_LENGTH + 1)));
});

test('solo acepta hojas de estilo externas HTTPS', () => {
  assert.equal(getStylesheetUrlIssue('https://cdn.example.com/efectos.css'), null);
  assert.equal(sanitizeStylesheetUrl(' https://cdn.example.com/efectos.css '), 'https://cdn.example.com/efectos.css');
  assert.ok(getStylesheetUrlIssue('http://cdn.example.com/efectos.css'));
  assert.ok(getStylesheetUrlIssue('javascript:alert(1)'));
  assert.ok(getStylesheetUrlIssue('https://user:pass@example.com/a.css'));
  assert.ok(getStylesheetUrlIssue('https://example.com/a b.css'));
  assert.equal(sanitizeStylesheetUrl('http://cdn.example.com/efectos.css'), '');
});

test('el backend acepta los campos avanzados y descarta CSS peligroso', () => {
  const clean = sanitizeLandingContent({
    sections: {
      advanced: {
        custom_css: '.bg-cuadricula { background: #111; }',
        custom_css_url: 'https://cdn.example.com/efectos.css',
      },
      gallery: { custom_class: 'bg-cuadricula' },
    },
    visible_sections: ['advanced', 'gallery'],
  });

  assert.equal(clean.ok, true);
  if (!clean.ok) return;
  const sections = clean.value.sections as Record<string, Record<string, unknown>>;
  assert.equal(sections.advanced.custom_css, '.bg-cuadricula { background: #111; }');
  assert.equal(sections.advanced.custom_css_url, 'https://cdn.example.com/efectos.css');
  assert.equal((sections.gallery as Record<string, unknown>).custom_class, 'bg-cuadricula');

  const unsafe = sanitizeLandingContent({
    sections: {
      advanced: {
        custom_css: '@import url("https://evil.example/x.css");',
        custom_css_url: 'http://evil.example/x.css',
      },
      gallery: { custom_class: 'ok"><script>' },
    },
  });
  assert.equal(unsafe.ok, true);
  if (!unsafe.ok) return;
  const badSections = unsafe.value.sections as Record<string, Record<string, unknown>>;
  assert.equal(badSections.advanced.custom_css, '');
  assert.equal(badSections.advanced.custom_css_url, '');
  assert.equal(badSections.gallery.custom_class, '');
});
