import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ============================================================================
// MULTI-TENANT TYPES
// ============================================================================

// Duración del trial para la beta de prospección directa.
// El backend (Edge Functions) es la fuente de verdad para este valor.
// El frontend lo usa solo para UI informativa — nunca para decisiones de acceso.
export const TRIAL_DAYS = 16;

export type Business = {
  id: string;
  name: string;
  slug: string;
  // owner_email NO se incluye: no lo expone la vista public_businesses ni debe llegar al cliente
  logo_url: string | null;
  is_active: boolean;
  // Campos sensibles: opcionales porque la vista pública no los expone.
  // Solo se populan cuando se carga el negocio post-login (admin panel).
  plan?: string;
  is_trial?: boolean;
  trial_ends_at?: string | null;
  // Limite de productos activos de la Tienda, personalizado para este negocio
  // (extra pago). null/undefined = usa el limite general del plan.
  product_limit?: number | null;
  timezone: string;
  currency: string;
  language?: string;
  created_at?: string;
  updated_at?: string;
};

// ============================================================================
// BOOKING TYPES
// ============================================================================

export type Booking = {
  id: string;
  business_id: string;
  booking_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  booking_date: string;
  booking_time: string;
  payment_status: 'approved' | 'pending' | 'rejected';
  payment_id: string | null;
  preference_id: string | null;
  booking_status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  amount: number;
  notas_admin: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
};

export type AvailabilitySetting = {
  id: string;
  business_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
};

export type BlockedDate = {
  id: string;
  business_id: string;
  date: string;
  reason: string | null;
};

export type ServicePackFeature = {
  icon: string;
  text: string;
  price?: string;
};

export type ServicePack = {
  features?: ServicePackFeature[];
  bg_color?: string;
  text_color?: string;
};

export type Service = {
  id: string;
  business_id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  duration_minutes: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  landing_plan_index?: number | null;
  pack?: ServicePack | null;
  created_at: string;
};

export type Settings = {
  id: string;
  business_id: string;
  price: number;
  currency: string;
  slot_duration_minutes: number;
};

export type ShopBannerConfig = {
  enabled: boolean;
  text: string;
  button_text: string;
  button_url: string;
  end_date: string;
  gradient_from: string;
  gradient_to: string;
  text_color: string;
};

export type ShopPopupConfig = {
  enabled: boolean;
  title: string;
  subtitle: string;
  description: string;
  button_text: string;
  button_url: string;
  // Puede quedar vacio si el negocio borra la imagen del popup.
  image_url: string | null;
  overlay_color: string;
  overlay_opacity: number;
};

export type ShopSocialEntry = {
  id: string;
  name: string;
  product: string;
  location: string;
  time_ago: string;
};

export type ShopSocialConfig = {
  enabled: boolean;
  entries: ShopSocialEntry[];
  interval_seconds: number;
};

export type ShopGeneralConfig = {
  show_in_booking: boolean;
};

// Colores PROPIOS de la tienda.
//
// Van aparte de los colores de branding (primary_color, background_color,
// card_bg_color, text_color) a proposito: esos son los de la Bio y la Landing,
// y compartirlos hacia que cambiar la paleta de la tienda te repinta el sitio
// entero. Guardarlos en shop_config.colors permite vender la tienda por
// separado mas adelante, con su propia identidad visual.
//
// Solo se guardan los que el negocio elige a mano; el resto se completa en el
// cliente con los tokens del tema elegido (ver applyShopColorVars).
export type ShopColorsConfig = {
  primary: string;
  primary_hover: string;
  primary_light: string;
  background: string;
  card_bg: string;
  text: string;
  text_muted: string;
  border: string;
};

export type ShopConfig = {
  banner: ShopBannerConfig | null;
  popup: ShopPopupConfig | null;
  social: ShopSocialConfig | null;
  general: ShopGeneralConfig | null;
  colors: ShopColorsConfig | null;
};

export type Branding = {
  id: string;
  business_id: string;
  logo_url: string;
  logo_shape: 'circle' | 'square';
  title: string;
  subtitle: string;
  primary_color: string;
  background_color: string;
  card_bg_color: string;
  text_color: string;
  muted_color: string;
  caption_color: string;
  font_heading: string;
  font_body: string;
  background_image_url: string;
  bg_opacity: number;
  overlay_color: string;
  header_color: string;
  header_opacity: number;
  header_title_color: string | null;
  header_description_color: string | null;
  main_title_color: string | null;
  main_description_color: string | null;
  shop_config: ShopConfig | null;
  updated_at: string;
};

// ============================================================================
// WAITING LIST TYPES
// ============================================================================

export type WaitingListItem = {
  id: string;
  business_id: string;
  nombre: string;
  telefono: string;
  email: string;
  fecha_deseada: string;
  horario_deseado: string | null;
  servicio: string | null;
  estado: 'pendiente' | 'contactado' | 'convertido' | 'cancelado';
  notas: string | null;
  created_at: string;
  updated_at: string;
};

// ============================================================================
// LANDING PAGE TYPES
// ============================================================================

export type LandingPage = {
  id: string;
  business_id: string;
  slug: string;
  template: string;
  sections: Record<string, unknown>;
  theme: Record<string, unknown>;
  status: 'draft' | 'published';
  visible_sections: string[];
  logo_url: string | null;
  seo: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};
