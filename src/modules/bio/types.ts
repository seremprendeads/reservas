export type BioTextStyleSlot = 'title' | 'description' | 'text' | 'links';

export type BioTextStyle = {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  italic?: boolean;
};

export type BioTextStyles = Partial<Record<BioTextStyleSlot, BioTextStyle>>;

export type BioProfile = {
  id: string;
  business_id: string;
  admin_email: string;
  slug: string;
  name: string;
  description: string;
  avatar_url: string | null;
  city: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  social_instagram: string | null;
  social_tiktok: string | null;
  social_facebook: string | null;
  social_youtube: string | null;
  social_twitter: string | null;
  social_linkedin: string | null;
  social_icon_color: string | null;
  primary_color: string;
  title_color: string | null;
  description_color: string | null;
  text_styles: BioTextStyles | null;
  bg_type: 'solid' | 'gradient' | 'image';
  bg_solid_color: string;
  bg_gradient_from: string;
  bg_gradient_to: string;
  bg_image_url: string | null;
  bg_position: string;
  bg_opacity: number;
  bg_overlay_color: string;
  button_style: 'rounded' | 'pill' | 'square';
  button_shadow: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type BioLink = {
  id: string;
  profile_id: string;
  title: string;
  url: string;
  icon: string | null;
  color: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

export type BioStats = {
  totalVisits: number;
  totalClicks: number;
  clicksByLink: { link_id: string; title: string; count: number }[];
  dailyClicks: { date: string; count: number }[];
  topLink: string;
};

export const DEFAULT_PROMO_LABEL = 'Promociones y descuentos';

export function isPromoIcon(icon: string | null | undefined): boolean {
  return icon === 'promo' || !!icon?.startsWith('promo:');
}

export function promoLabelFromIcon(icon: string | null | undefined): string {
  if (!icon?.startsWith('promo:')) return DEFAULT_PROMO_LABEL;
  return icon.slice('promo:'.length).trim() || DEFAULT_PROMO_LABEL;
}

export function promoIconForLabel(label: string): string {
  return `promo:${label.trim() || DEFAULT_PROMO_LABEL}`;
}