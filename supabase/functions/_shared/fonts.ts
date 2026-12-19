/**
 * Tipografías permitidas y stacks canónicos compartidos por los sanitizadores
 * del servidor. Las fuentes de la landing y el branding salen de esta lista:
 * cualquier otro valor se rechaza o cae al default.
 */

export const BRANDING_FONT_NAMES = new Set([
  "Newsreader",
  "Fraunces",
  "Playfair Display",
  "Cormorant Garamond",
  "Libre Baskerville",
  "DM Serif Display",
  "Geist",
  "Inter",
  "Manrope",
  "Plus Jakarta Sans",
  "Instrument Sans",
  "Poppins",
  "Outfit",
  "Dancing Script",
]);

export const BIO_FONT_STACKS: Record<string, string> = {
  Newsreader: "Newsreader, Georgia, serif",
  Fraunces: "Fraunces, Georgia, serif",
  "Playfair Display": "'Playfair Display', Georgia, serif",
  "Cormorant Garamond": "'Cormorant Garamond', Georgia, serif",
  "Libre Baskerville": "'Libre Baskerville', Georgia, serif",
  "DM Serif Display": "'DM Serif Display', Georgia, serif",
  "Dancing Script": "'Dancing Script', cursive",
  Geist: "Geist, system-ui, sans-serif",
  Inter: "Inter, system-ui, sans-serif",
  Manrope: "Manrope, system-ui, sans-serif",
  "Plus Jakarta Sans": "'Plus Jakarta Sans', system-ui, sans-serif",
  "Instrument Sans": "'Instrument Sans', system-ui, sans-serif",
  Poppins: "Poppins, system-ui, sans-serif",
  Outfit: "Outfit, system-ui, sans-serif",
  "JetBrains Mono": "'JetBrains Mono', monospace",
};

export function isAllowedBrandingFont(value: string): boolean {
  return BRANDING_FONT_NAMES.has(value);
}

export function bioFontStack(name: string, kind: "heading" | "body"): string {
  const stack = BIO_FONT_STACKS[name];
  if (stack) return stack;
  return kind === "heading"
    ? "Newsreader, Georgia, serif"
    : "Inter, system-ui, sans-serif";
}
