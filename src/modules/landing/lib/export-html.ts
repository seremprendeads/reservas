function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function absolutizeCssUrls(css: string): string {
  const base = typeof document !== 'undefined' ? document.baseURI : '';
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (match, _quote, raw: string) => {
    const value = raw.trim();
    if (!value || /^(?:data:|https?:|blob:|#)/i.test(value)) return match;
    try {
      return `url("${new URL(value, base).href}")`;
    } catch {
      return match;
    }
  });
}

function collectPageStyles(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const text = Array.from(sheet.cssRules)
        .map(rule => rule.cssText)
        .join('\n');
      if (text.trim()) chunks.push(absolutizeCssUrls(text));
    } catch {
      if (sheet.href) chunks.push(`@import url("${sheet.href}");`);
    }
  }
  return chunks.join('\n');
}

export function buildStandaloneHtml(root: HTMLElement, title: string): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, title, meta').forEach(node => node.remove());
  clone.removeAttribute('data-landing-root');

  const css = collectPageStyles();
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title || 'Sitio web')}</title>
<style>
${css}
</style>
</head>
<body style="margin:0">
${clone.outerHTML}
</body>
</html>`;
}

export function downloadHtmlFile(filename: string, html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
