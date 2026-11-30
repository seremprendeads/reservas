-- Encuadre de la imagen de fondo de la Bio.
-- Guarda una posicion CSS (por ejemplo '50% 50%') para elegir que parte de la
-- foto se ve cuando background-size: cover recorta la imagen.

ALTER TABLE bio_profiles
  ADD COLUMN IF NOT EXISTS bg_position TEXT NOT NULL DEFAULT '50% 50%';

DO $$ BEGIN
  ALTER TABLE bio_profiles ADD CONSTRAINT bio_profiles_bg_position_check
    CHECK (bg_position IN (
      '0% 0%', '50% 0%', '100% 0%',
      '0% 50%', '50% 50%', '100% 50%',
      '0% 100%', '50% 100%', '100% 100%'
    ));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- La vista publica se recrea agregando la columna al final para conservar el
-- orden de las columnas existentes y no romper dependencias (policies, etc.).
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
    bg_position
  FROM bio_profiles
  WHERE is_active = true;

GRANT SELECT ON public_bio_profiles TO anon, authenticated;
