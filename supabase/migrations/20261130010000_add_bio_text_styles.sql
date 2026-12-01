-- Tipografia configurable de la Bio.
-- Guarda un objeto por slot: title, description, text y links.
-- Cada slot puede tener fontFamily, fontSize, fontWeight e italic.

ALTER TABLE bio_profiles
  ADD COLUMN IF NOT EXISTS text_styles JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$ BEGIN
  ALTER TABLE bio_profiles ADD CONSTRAINT bio_profiles_text_styles_object
    CHECK (jsonb_typeof(text_styles) = 'object');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- La vista publica se recrea agregando la columna al final para conservar el
-- orden de las columnas existentes y no romper dependencias.
CREATE OR REPLACE VIEW public_bio_profiles AS
  SELECT
    id,
    business_id,
    slug,
    name,
    description,
    avatar_url,
    city,
    whatsapp,
    email,
    website,
    social_instagram,
    social_tiktok,
    social_facebook,
    social_youtube,
    social_twitter,
    social_linkedin,
    social_icon_color,
    primary_color,
    title_color,
    description_color,
    bg_type,
    bg_solid_color,
    bg_gradient_from,
    bg_gradient_to,
    bg_image_url,
    bg_opacity,
    bg_overlay_color,
    button_style,
    button_shadow,
    is_active,
    created_at,
    updated_at,
    bg_position,
    text_styles
  FROM bio_profiles
  WHERE is_active = true;

GRANT SELECT ON public_bio_profiles TO anon, authenticated;
