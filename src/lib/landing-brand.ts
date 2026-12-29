export interface LandingBrandLogo {
  logoUrl: string;
  logoShape: '' | 'circle' | 'square';
}

export function getLandingBrandLogo(landing: unknown): LandingBrandLogo {
  if (!landing || typeof landing !== 'object') {
    return { logoUrl: '', logoShape: '' };
  }

  const row = landing as Record<string, unknown>;
  const sections = row.sections && typeof row.sections === 'object'
    ? row.sections as Record<string, unknown>
    : {};
  const header = sections.header && typeof sections.header === 'object'
    ? sections.header as Record<string, unknown>
    : {};
  const hero = sections.hero && typeof sections.hero === 'object'
    ? sections.hero as Record<string, unknown>
    : {};

  const pickUrl = (value: unknown) => typeof value === 'string' ? value.trim() : '';
  const logoUrl = pickUrl(row.logo_url)
    || pickUrl(header.logo_image_url)
    || pickUrl(hero.logo_url);
  const logoShape = header.logo_shape === 'square'
    ? 'square'
    : header.logo_shape === 'circle'
    ? 'circle'
    : '';

  return { logoUrl, logoShape };
}
