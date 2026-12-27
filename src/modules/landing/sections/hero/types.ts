export type HeroTemplate = 'centered' | 'image' | 'video';

export interface HeroBaseData {
  logo_url: string | null;
  logo_shape?: 'circle' | 'square';
  logo_caption: string;
  title: string;
  subtitle: string;
  description: string;
  primary_button_text: string;
  primary_button_url: string;
  secondary_button_text: string;
  secondary_button_url: string;
  background_color: string;
  background_gradient_enabled?: boolean;
  background_gradient_from_color?: string;
  background_gradient_mid_color?: string;
  background_gradient_to_color?: string;
  background_gradient_angle?: number;
  background_image: string | null;
  background_fixed?: boolean;
  // Que parte de la foto de fondo queda a la vista. Formato CSS
  // background-position, ej. '50% 20%'. Por defecto, centrada.
  background_position?: string;
  overlay_opacity: number;
  // Tamaño (px) y color propios de cada texto. null = usar el estilo por
  // defecto de la plantilla (tamaño responsive de Tailwind, color derivado
  // del tema y de si hay imagen de fondo).
  logo_caption_size: number | null;
  logo_caption_color: string | null;
  logo_caption_weight: string | null;
  logo_caption_italic: string | null;
  logo_caption_transform: string | null;
  title_size: number | null;
  title_color: string | null;
  subtitle_size: number | null;
  subtitle_color: string | null;
  description_size: number | null;
  description_color: string | null;
}

export interface HeroCenteredData extends HeroBaseData {
  hero_template: 'centered';
}

export interface HeroImageData extends HeroBaseData {
  hero_template: 'image';
  cover_image: string | null;
  // Que parte de la foto queda a la vista cuando el recuadro la recorta.
  // Formato CSS object-position, ej. '50% 20%'. Por defecto, centrada.
  cover_position?: string;
}

export interface HeroVideoData extends HeroBaseData {
  hero_template: 'video';
  video_url: string;
}

export type HeroData = HeroCenteredData | HeroImageData | HeroVideoData;

export const HERO_TEMPLATE_LABELS: Record<HeroTemplate, string> = {
  centered: 'Centrada',
  image: 'Con Imagen',
  video: 'Con Video',
};

export const HERO_TEMPLATE_DESCRIPTIONS: Record<HeroTemplate, string> = {
  centered: 'Texto centrado con fondo de color o imagen',
  image: 'Texto a la izquierda, imagen a la derecha',
  video: 'Video de YouTube o Vimeo como fondo',
};

export function createDefaultHeroData(template: HeroTemplate, existing?: Partial<HeroBaseData>): HeroData {
  const base: HeroBaseData = {
    logo_url: existing?.logo_url ?? null,
    logo_shape: existing?.logo_shape ?? 'square',
    logo_caption: existing?.logo_caption ?? '',
    title: existing?.title ?? 'Tu negocio de confianza',
    subtitle: existing?.subtitle ?? 'Descripción breve de tu negocio.',
    description: existing?.description ?? '',
    primary_button_text: existing?.primary_button_text ?? 'Reservar Turno',
    primary_button_url: existing?.primary_button_url ?? '#contacto',
    secondary_button_text: existing?.secondary_button_text ?? 'Conocer más',
    secondary_button_url: existing?.secondary_button_url ?? '#nosotros',
    background_color: existing?.background_color ?? '#111827',
    background_gradient_enabled: existing?.background_gradient_enabled ?? false,
    background_gradient_from_color: existing?.background_gradient_from_color ?? '',
    background_gradient_mid_color: existing?.background_gradient_mid_color ?? '',
    background_gradient_to_color: existing?.background_gradient_to_color ?? '',
    background_gradient_angle: existing?.background_gradient_angle ?? 90,
    background_image: existing?.background_image ?? null,
    background_fixed: existing?.background_fixed,
    background_position: existing?.background_position,
    overlay_opacity: existing?.overlay_opacity ?? 40,
    logo_caption_size: existing?.logo_caption_size ?? null,
    logo_caption_color: existing?.logo_caption_color ?? null,
    logo_caption_weight: existing?.logo_caption_weight ?? null,
    logo_caption_italic: existing?.logo_caption_italic ?? null,
    logo_caption_transform: existing?.logo_caption_transform ?? null,
    title_size: existing?.title_size ?? null,
    title_color: existing?.title_color ?? null,
    subtitle_size: existing?.subtitle_size ?? null,
    subtitle_color: existing?.subtitle_color ?? null,
    description_size: existing?.description_size ?? null,
    description_color: existing?.description_color ?? null,
  };

  switch (template) {
    case 'centered':
      return { ...base, hero_template: 'centered' };
    case 'image':
      return { ...base, hero_template: 'image', cover_image: null, cover_position: '50% 50%' };
    case 'video':
      return { ...base, hero_template: 'video', video_url: '' };
  }
}

export function migrateHeroData(oldHero: Record<string, unknown>): HeroData {
  const template = (oldHero.hero_template as HeroTemplate) || 'centered';
  return createDefaultHeroData(template, {
    logo_url: (oldHero.logo_url as string) || null,
    logo_caption: (oldHero.logo_caption as string) || '',
    title: (oldHero.title as string) || 'Tu negocio de confianza',
    subtitle: (oldHero.subtitle as string) || '',
    description: (oldHero.description as string) || '',
    primary_button_text: (oldHero.cta_text as string) || '',
    primary_button_url: '#contacto',
    secondary_button_text: (oldHero.cta_secondary_text as string) || '',
    secondary_button_url: '#nosotros',
    background_color: (oldHero.background_color as string) || '#111827',
    background_image: (oldHero.image_url as string) || null,
    overlay_opacity: (oldHero.overlay_opacity as number) || 40,
  });
}