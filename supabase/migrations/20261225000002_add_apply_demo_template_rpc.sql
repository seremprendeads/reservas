-- ============================================================================
-- Aplicación atómica de una plantilla demo.
--
-- Una sola transacción actualiza:
--   1. landing_pages (publicada)
--   2. branding (logo/fondo demo + colores/tipografías del tema)
--   3. bio_profiles (crea si no existe o actualiza todos los perfiles propios)
--   4. shop_products demo-1..demo-3 (sin tocar productos propios)
--   5. services de Planes (sin tocar servicios manuales)
--
-- No se confía en el cliente: se revalidan permisos, allowlist de imágenes,
-- galería de 6, productos, límites, confirmación de reemplazo de imágenes y
-- colisiones de slug dentro de la misma transacción.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.demo_image_url_ok(p_url text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT
    p_url IS NOT NULL
    AND p_url = btrim(p_url)
    AND char_length(p_url) BETWEEN 1 AND 2048
    AND p_url !~ '[[:space:][:cntrl:]]'
    AND strpos(p_url, chr(92)) = 0
    AND p_url ~* '^https://images\.(unsplash|pexels)\.com([/?#]|$)';
$function$;

CREATE OR REPLACE FUNCTION public.demo_color_ok(p_color text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT
    p_color IS NOT NULL
    AND char_length(p_color) <= 80
    AND (
      p_color ~* '^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$'
      OR p_color ~* '^(rgb|rgba|hsl|hsla)\([[:space:][-+0-9.%,\/]+\)$'
      OR p_color ~* '^[a-z]{3,20}$'
    );
$function$;

CREATE OR REPLACE FUNCTION public.demo_font_ok(p_font text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT p_font = ANY (ARRAY[
    'Newsreader',
    'Fraunces',
    'Playfair Display',
    'Cormorant Garamond',
    'Libre Baskerville',
    'DM Serif Display',
    'Geist',
    'Inter',
    'Manrope',
    'Plus Jakarta Sans',
    'Instrument Sans',
    'Poppins',
    'Outfit',
    'Dancing Script'
  ]::text[]);
$function$;

CREATE OR REPLACE FUNCTION public.demo_bio_text_styles(
  p_styles jsonb,
  p_heading_stack text,
  p_body_stack text
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  v_base jsonb;
  v_slot text;
  v_current jsonb;
  v_heading text := coalesce(nullif(btrim(p_heading_stack), ''), 'Newsreader, Georgia, serif');
  v_body text := coalesce(nullif(btrim(p_body_stack), ''), 'Inter, system-ui, sans-serif');
BEGIN
  v_base := CASE
    WHEN p_styles IS NOT NULL AND jsonb_typeof(p_styles) = 'object' THEN p_styles
    ELSE '{}'::jsonb
  END;

  FOREACH v_slot IN ARRAY ARRAY['title', 'description', 'text', 'links'] LOOP
    v_current := CASE
      WHEN jsonb_typeof(v_base -> v_slot) = 'object' THEN v_base -> v_slot
      ELSE '{}'::jsonb
    END;
    v_base := jsonb_set(
      v_base,
      ARRAY[v_slot],
      v_current || jsonb_build_object(
        'fontFamily',
        CASE WHEN v_slot = 'title' THEN v_heading ELSE v_body END
      ),
      true
    );
  END LOOP;

  RETURN v_base;
END;
$function$;

-- Extrae URLs de campos de imagen conocidos dentro de un JSON de landing.
CREATE OR REPLACE FUNCTION public.demo_extract_image_urls(
  p_value jsonb,
  p_key text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  v_out jsonb := '[]'::jsonb;
  v_key text;
  v_child jsonb;
  v_image_keys text[] := ARRAY[
    'url',
    'image_url',
    'logo_image_url',
    'logo_url',
    'presentation_image_url',
    'cover_image',
    'background_image',
    'og_image',
    'twitter_image',
    'business_logo',
    'image'
  ];
BEGIN
  IF p_value IS NULL THEN
    RETURN v_out;
  END IF;

  IF jsonb_typeof(p_value) = 'object' THEN
    FOR v_key, v_child IN SELECT key, value FROM jsonb_each(p_value) LOOP
      IF v_key = ANY (v_image_keys) AND jsonb_typeof(v_child) = 'string' THEN
        v_out := v_out || jsonb_build_array(v_child #>> '{}');
      ELSIF jsonb_typeof(v_child) IN ('object', 'array') THEN
        v_out := v_out || public.demo_extract_image_urls(v_child, v_key);
      END IF;
    END LOOP;
  ELSIF jsonb_typeof(p_value) = 'array' THEN
    FOR v_child IN SELECT value FROM jsonb_array_elements(p_value) LOOP
      IF jsonb_typeof(v_child) = 'string' THEN
        IF p_key = ANY (v_image_keys) THEN
          v_out := v_out || jsonb_build_array(v_child #>> '{}');
        END IF;
      ELSIF jsonb_typeof(v_child) IN ('object', 'array') THEN
        v_out := v_out || public.demo_extract_image_urls(v_child, p_key);
      END IF;
    END LOOP;
  END IF;

  RETURN v_out;
END;
$function$;

CREATE OR REPLACE FUNCTION public.demo_has_foreign_images(
  p_existing jsonb,
  p_incoming jsonb
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(public.demo_extract_image_urls(p_existing, '')) AS e(url)
    WHERE btrim(e.url) <> ''
      AND NOT jsonb_exists(
        public.demo_extract_image_urls(p_incoming, ''),
        btrim(e.url)
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.apply_demo_template(
  p_business_id uuid,
  p_admin_email text,
  p_landing jsonb,
  p_branding jsonb,
  p_bio jsonb,
  p_products jsonb,
  p_services jsonb,
  p_confirm_overwrite boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_business record;
  v_admin_email text;
  v_now timestamptz := now();
  v_confirm boolean := coalesce(p_confirm_overwrite, false);

  v_existing_landing record;
  v_landing_found boolean := false;
  v_landing_id uuid;
  v_landing_created boolean := false;
  v_landing_slug text;

  v_existing_branding record;
  v_branding_found boolean := false;
  v_branding_field text;
  v_shop_config jsonb;

  v_existing_profiles jsonb := '[]'::jsonb;
  v_profile_count integer := 0;
  v_profile record;
  v_bio_slug text;
  v_bio_created boolean := false;
  v_bio_updated integer := 0;
  v_heading_stack text;
  v_body_stack text;
  v_bio_primary text;

  v_overwrite_required boolean := false;

  v_products_created integer := 0;
  v_products_updated integer := 0;
  v_products_skipped integer := 0;
  v_new_actives integer := 0;
  v_active_count integer := 0;
  v_limit integer := 12;
  v_product jsonb;
  v_product_key text;
  v_product_price numeric;
  v_product_images jsonb;
  v_product_image_count integer;
  v_product_image_distinct integer;
  v_product_idx integer;
  v_product_row record;
  v_products_found boolean;

  v_services_created integer := 0;
  v_services_updated integer := 0;
  v_services_deleted integer := 0;
  v_desired_indexes integer[] := '{}';
  v_service jsonb;
  v_service_index integer;
  v_service_price numeric;
  v_service_sort integer;
  v_service_row record;
  v_services_found boolean;
  v_gallery jsonb;
  v_gallery_count integer;
  v_gallery_distinct integer;
  v_landing_logo text;
BEGIN
  -- Serializa la aplicación de demos y evita carreras de slug dentro de esta RPC.
  PERFORM pg_advisory_xact_lock(hashtextextended('apply_demo_template', 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('demo_business:' || p_business_id::text, 0));

  -- ── Permisos y negocio ────────────────────────────────────────────────
  SELECT b.id, b.name, b.slug, b.product_limit
    INTO v_business
  FROM public.businesses b
  WHERE b.id = p_business_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'demo_invalid:negocio no encontrado';
  END IF;

  IF NOT public.business_has_module(p_business_id, 'landing') THEN
    RAISE EXCEPTION 'module_not_allowed';
  END IF;

  v_admin_email := btrim(coalesce(p_admin_email, ''));
  IF v_admin_email = '' OR char_length(v_admin_email) > 254 THEN
    RAISE EXCEPTION 'demo_invalid:admin_email';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.business_id = p_business_id
      AND lower(a.email) = lower(v_admin_email)
  ) THEN
    RAISE EXCEPTION 'admin_invalid';
  END IF;

  -- ── Validar landing/galería ───────────────────────────────────────────
  IF coalesce(jsonb_typeof(p_landing), '') <> 'object' THEN
    RAISE EXCEPTION 'demo_invalid:landing';
  END IF;
  IF coalesce(jsonb_typeof(p_landing -> 'sections'), '') <> 'object'
     OR coalesce(jsonb_typeof(p_landing -> 'theme'), '') <> 'object' THEN
    RAISE EXCEPTION 'demo_invalid:landing';
  END IF;

  v_landing_slug := btrim(coalesce(p_landing ->> 'slug', ''));
  IF v_landing_slug = ''
     OR char_length(v_landing_slug) > 120
     OR v_landing_slug ~ '[[:space:][:cntrl:]]' THEN
    RAISE EXCEPTION 'demo_invalid:slug de landing';
  END IF;

  v_landing_logo := nullif(btrim(coalesce(p_landing ->> 'logo_url', '')), '');
  IF v_landing_logo IS NOT NULL AND NOT public.demo_image_url_ok(v_landing_logo) THEN
    RAISE EXCEPTION 'demo_invalid:logo de landing';
  END IF;

  v_gallery := p_landing #> '{sections,gallery,images}';
  IF coalesce(jsonb_typeof(v_gallery), '') <> 'array' THEN
    RAISE EXCEPTION 'demo_invalid:galeria demo';
  END IF;

  v_gallery_count := jsonb_array_length(v_gallery);
  IF v_gallery_count <> 6 THEN
    RAISE EXCEPTION 'demo_invalid:la galeria demo debe tener exactamente 6 imagenes';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_gallery) AS e(value)
    WHERE CASE
      WHEN jsonb_typeof(e.value) = 'object' THEN
        jsonb_typeof(e.value -> 'url') IS DISTINCT FROM 'string'
        OR NOT public.demo_image_url_ok(e.value ->> 'url')
      WHEN jsonb_typeof(e.value) = 'string' THEN
        NOT public.demo_image_url_ok(e.value #>> '{}')
      ELSE true
    END
  ) THEN
    RAISE EXCEPTION 'demo_invalid:galeria demo con imagen no permitida';
  END IF;

  SELECT count(DISTINCT CASE
      WHEN jsonb_typeof(e.value) = 'object' THEN e.value ->> 'url'
      ELSE e.value #>> '{}'
    END)
    INTO v_gallery_distinct
  FROM jsonb_array_elements(v_gallery) AS e(value);

  IF v_gallery_distinct <> 6 THEN
    RAISE EXCEPTION 'demo_invalid:galeria demo con imagenes repetidas';
  END IF;

  -- ── Validar branding ──────────────────────────────────────────────────
  IF coalesce(jsonb_typeof(p_branding), '') <> 'object' THEN
    RAISE EXCEPTION 'demo_invalid:branding';
  END IF;

  IF NOT public.demo_image_url_ok(p_branding ->> 'logo_url')
     OR NOT public.demo_image_url_ok(p_branding ->> 'background_image_url') THEN
    RAISE EXCEPTION 'demo_invalid:branding con imagen no permitida';
  END IF;

  FOREACH v_branding_field IN ARRAY ARRAY[
    'primary_color',
    'background_color',
    'card_bg_color',
    'text_color',
    'muted_color',
    'caption_color',
    'overlay_color',
    'header_color',
    'header_title_color',
    'header_description_color',
    'main_title_color',
    'main_description_color'
  ] LOOP
    IF NOT public.demo_color_ok(p_branding ->> v_branding_field) THEN
      RAISE EXCEPTION 'demo_invalid:branding %', v_branding_field;
    END IF;
  END LOOP;

  IF NOT public.demo_font_ok(p_branding ->> 'font_heading')
     OR NOT public.demo_font_ok(p_branding ->> 'font_body') THEN
    RAISE EXCEPTION 'demo_invalid:branding tipografia';
  END IF;

  IF jsonb_typeof(p_branding -> 'shop_config') IS NOT NULL
     AND jsonb_typeof(p_branding -> 'shop_config') NOT IN ('object', 'null') THEN
    RAISE EXCEPTION 'demo_invalid:branding shop_config';
  END IF;

  v_shop_config := CASE
    WHEN jsonb_typeof(p_branding -> 'shop_config') = 'object' THEN p_branding -> 'shop_config'
    ELSE NULL
  END;

  -- ── Validar Bio ───────────────────────────────────────────────────────
  IF coalesce(jsonb_typeof(p_bio), '') <> 'object' THEN
    RAISE EXCEPTION 'demo_invalid:bio';
  END IF;

  IF NOT public.demo_image_url_ok(p_bio ->> 'avatar_url')
     OR NOT public.demo_image_url_ok(p_bio ->> 'bg_image_url') THEN
    RAISE EXCEPTION 'demo_invalid:bio con imagen no permitida';
  END IF;

  v_heading_stack := btrim(coalesce(p_bio ->> 'heading_stack', ''));
  v_body_stack := btrim(coalesce(p_bio ->> 'body_stack', ''));
  IF v_heading_stack = '' OR char_length(v_heading_stack) > 200
     OR v_heading_stack ~ '[[:cntrl:]]'
     OR v_body_stack = '' OR char_length(v_body_stack) > 200
     OR v_body_stack ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'demo_invalid:bio tipografia';
  END IF;

  v_bio_primary := p_bio ->> 'primary_color';
  IF NOT public.demo_color_ok(v_bio_primary) THEN
    RAISE EXCEPTION 'demo_invalid:bio primary_color';
  END IF;

  v_bio_slug := btrim(coalesce(p_bio ->> 'slug', ''));
  IF v_bio_slug <> '' AND v_bio_slug !~ '^[a-z0-9][a-z0-9-]*$' THEN
    RAISE EXCEPTION 'demo_invalid:bio slug';
  END IF;

  -- ── Validar productos demo ────────────────────────────────────────────
  IF coalesce(jsonb_typeof(p_products), '') <> 'array'
     OR jsonb_array_length(p_products) <> 3 THEN
    RAISE EXCEPTION 'demo_invalid:se requieren 3 productos demo';
  END IF;

  IF (
    SELECT count(DISTINCT e.value ->> 'demo_key')
    FROM jsonb_array_elements(p_products) AS e(value)
  ) <> 3 OR EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_products) AS e(value)
    WHERE coalesce(e.value ->> 'demo_key', '') NOT IN ('demo-1', 'demo-2', 'demo-3')
  ) THEN
    RAISE EXCEPTION 'demo_invalid:demo_key invalido o repetido';
  END IF;

  FOREACH v_product IN ARRAY (
    SELECT array_agg(e.value ORDER BY (e.value ->> 'demo_key'))
    FROM jsonb_array_elements(p_products) AS e(value)
  ) LOOP
    v_product_key := v_product ->> 'demo_key';

    IF jsonb_typeof(v_product -> 'name') IS DISTINCT FROM 'string'
       OR btrim(coalesce(v_product ->> 'name', '')) = ''
       OR char_length(v_product ->> 'name') > 500 THEN
      RAISE EXCEPTION 'demo_invalid:% sin nombre', v_product_key;
    END IF;

    IF (v_product ? 'description')
       AND jsonb_typeof(v_product -> 'description') NOT IN ('string', 'null') THEN
      RAISE EXCEPTION 'demo_invalid:% descripcion', v_product_key;
    END IF;

    IF jsonb_typeof(v_product -> 'price') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'demo_invalid:% precio', v_product_key;
    END IF;
    v_product_price := (v_product ->> 'price')::numeric;
    IF v_product_price < 0 OR v_product_price > 1000000000 THEN
      RAISE EXCEPTION 'demo_invalid:% precio fuera de rango', v_product_key;
    END IF;

    IF NOT public.demo_image_url_ok(v_product ->> 'image') THEN
      RAISE EXCEPTION 'demo_invalid:% imagen principal', v_product_key;
    END IF;

    IF (v_product ? 'images') AND jsonb_typeof(v_product -> 'images') NOT IN ('array', 'null') THEN
      RAISE EXCEPTION 'demo_invalid:% imagenes', v_product_key;
    END IF;

    v_product_images := CASE
      WHEN jsonb_typeof(v_product -> 'images') = 'array' THEN v_product -> 'images'
      ELSE '[]'::jsonb
    END;
    IF jsonb_typeof(v_product_images) <> 'array' OR jsonb_array_length(v_product_images) > 4 THEN
      RAISE EXCEPTION 'demo_invalid:% admite hasta 4 imagenes adicionales', v_product_key;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM jsonb_array_elements(v_product_images) AS img(value)
      WHERE jsonb_typeof(img.value) IS DISTINCT FROM 'string'
         OR NOT public.demo_image_url_ok(img.value #>> '{}')
    ) THEN
      RAISE EXCEPTION 'demo_invalid:% imagen adicional no permitida', v_product_key;
    END IF;

    v_product_image_count := jsonb_array_length(v_product_images);
    SELECT count(DISTINCT img.value #>> '{}')
      INTO v_product_image_distinct
    FROM jsonb_array_elements(v_product_images) AS img(value);

    IF v_product_image_distinct <> v_product_image_count
       OR EXISTS (
         SELECT 1
         FROM jsonb_array_elements(v_product_images) AS img(value)
         WHERE img.value #>> '{}' = v_product ->> 'image'
       ) THEN
      RAISE EXCEPTION 'demo_invalid:% imagenes repetidas', v_product_key;
    END IF;

    SELECT true INTO v_products_found
    FROM public.shop_products sp
    WHERE sp.business_id = p_business_id
      AND sp.demo_key = v_product_key
    LIMIT 1;

    IF NOT FOUND THEN
      v_new_actives := v_new_actives + 1;
    END IF;
  END LOOP;

  v_limit := coalesce(v_business.product_limit, 12);
  IF v_limit < 0 THEN
    v_limit := 12;
  END IF;

  SELECT count(*)
    INTO v_active_count
  FROM public.shop_products sp
  WHERE sp.business_id = p_business_id
    AND sp.is_active = true
    AND sp.deleted_at IS NULL;

  IF v_active_count + v_new_actives > v_limit THEN
    RAISE EXCEPTION 'product_limit_exceeded:%', v_limit;
  END IF;

  -- ── Validar servicios/planes ──────────────────────────────────────────
  IF p_services IS NULL THEN
    p_services := '[]'::jsonb;
  END IF;

  IF jsonb_typeof(p_services) <> 'array' THEN
    RAISE EXCEPTION 'demo_invalid:servicios';
  END IF;

  FOREACH v_service IN ARRAY (
    SELECT coalesce(array_agg(e.value ORDER BY (e.value ->> 'index')), ARRAY[]::jsonb[])
    FROM jsonb_array_elements(p_services) AS e(value)
  ) LOOP
    IF jsonb_typeof(v_service) <> 'object'
       OR coalesce(v_service ->> 'index', '') !~ '^[0-9]+$'
       OR btrim(coalesce(v_service ->> 'name', '')) = ''
       OR coalesce(v_service ->> 'price', '') !~ '^[0-9]+([.][0-9]+)?$' THEN
      RAISE EXCEPTION 'demo_invalid:servicio';
    END IF;

    v_service_index := (v_service ->> 'index')::integer;
    v_service_price := (v_service ->> 'price')::numeric;
    IF v_service_index > 10000 OR v_service_price < 0 OR v_service_price > 1000000000 THEN
      RAISE EXCEPTION 'demo_invalid:servicio fuera de rango';
    END IF;

    IF jsonb_typeof(v_service -> 'pack') IS NOT NULL
       AND jsonb_typeof(v_service -> 'pack') NOT IN ('object', 'null') THEN
      RAISE EXCEPTION 'demo_invalid:servicio pack';
    END IF;

    IF (v_service ? 'sort_order') AND coalesce(v_service ->> 'sort_order', '') !~ '^-?[0-9]+$' THEN
      RAISE EXCEPTION 'demo_invalid:servicio sort_order';
    END IF;

    IF v_service_index = ANY (v_desired_indexes) THEN
      RAISE EXCEPTION 'demo_invalid:servicio repetido';
    END IF;
    v_desired_indexes := array_append(v_desired_indexes, v_service_index);
  END LOOP;

  -- ── Datos existentes y confirmación de reemplazo de imágenes ──────────
  SELECT lp.id, lp.logo_url, lp.sections
    INTO v_existing_landing
  FROM public.landing_pages lp
  WHERE lp.business_id = p_business_id
  ORDER BY lp.created_at DESC
  LIMIT 1;
  v_landing_found := FOUND;

  SELECT bd.logo_url, bd.background_image_url
    INTO v_existing_branding
  FROM public.branding bd
  WHERE bd.business_id = p_business_id
  LIMIT 1;
  v_branding_found := FOUND;

  SELECT
    coalesce(jsonb_agg(jsonb_build_object(
      'id', bp.id,
      'avatar_url', bp.avatar_url,
      'bg_image_url', bp.bg_image_url
    )), '[]'::jsonb),
    count(*)
    INTO v_existing_profiles, v_profile_count
  FROM public.bio_profiles bp
  WHERE bp.business_id = p_business_id;

  IF v_landing_found AND public.demo_has_foreign_images(
    jsonb_build_object(
      'logo_url', coalesce(v_existing_landing.logo_url, ''),
      'sections', coalesce(v_existing_landing.sections, '{}'::jsonb)
    ),
    jsonb_build_object(
      'logo_url', coalesce(v_landing_logo, ''),
      'sections', coalesce(p_landing -> 'sections', '{}'::jsonb)
    )
  ) THEN
    v_overwrite_required := true;
  END IF;

  IF v_branding_found AND (
    (coalesce(v_existing_branding.logo_url, '') <> ''
      AND v_existing_branding.logo_url IS DISTINCT FROM (p_branding ->> 'logo_url'))
    OR (coalesce(v_existing_branding.background_image_url, '') <> ''
      AND v_existing_branding.background_image_url IS DISTINCT FROM (p_branding ->> 'background_image_url'))
  ) THEN
    v_overwrite_required := true;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_existing_profiles) AS e(value)
    WHERE (coalesce(e.value ->> 'avatar_url', '') <> ''
            AND (e.value ->> 'avatar_url') IS DISTINCT FROM (p_bio ->> 'avatar_url'))
       OR (coalesce(e.value ->> 'bg_image_url', '') <> ''
            AND (e.value ->> 'bg_image_url') IS DISTINCT FROM (p_bio ->> 'bg_image_url'))
  ) THEN
    v_overwrite_required := true;
  END IF;

  IF v_overwrite_required AND NOT v_confirm THEN
    RAISE EXCEPTION 'overwrite_confirmation_required';
  END IF;

  -- ── Landing ───────────────────────────────────────────────────────────
  IF EXISTS (
    SELECT 1
    FROM public.landing_pages lp
    WHERE lp.slug = v_landing_slug
      AND lp.business_id <> p_business_id
  ) THEN
    RAISE EXCEPTION 'landing_slug_taken';
  END IF;

  IF v_landing_found THEN
    BEGIN
      UPDATE public.landing_pages lp
      SET sections = p_landing -> 'sections',
          theme = p_landing -> 'theme',
          template = coalesce(nullif(p_landing ->> 'template', ''), 'creative'),
          visible_sections = coalesce(p_landing -> 'visible_sections', '[]'::jsonb),
          logo_url = v_landing_logo,
          slug = v_landing_slug,
          status = 'published',
          updated_at = v_now
      WHERE lp.id = v_existing_landing.id
        AND lp.business_id = p_business_id;
      v_landing_id := v_existing_landing.id;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'landing_slug_taken';
    END;
  ELSE
    BEGIN
      INSERT INTO public.landing_pages (
        business_id,
        slug,
        sections,
        theme,
        template,
        visible_sections,
        logo_url,
        status,
        updated_at
      ) VALUES (
        p_business_id,
        v_landing_slug,
        p_landing -> 'sections',
        p_landing -> 'theme',
        coalesce(nullif(p_landing ->> 'template', ''), 'creative'),
        coalesce(p_landing -> 'visible_sections', '[]'::jsonb),
        v_landing_logo,
        'published',
        v_now
      )
      RETURNING id INTO v_landing_id;
      v_landing_created := true;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'landing_slug_taken';
    END;
  END IF;

  -- ── Branding (conserva title, subtitle, logo_shape y opacidades) ──────
  INSERT INTO public.branding (
    business_id,
    logo_url,
    background_image_url,
    primary_color,
    background_color,
    card_bg_color,
    text_color,
    muted_color,
    caption_color,
    overlay_color,
    header_color,
    header_title_color,
    header_description_color,
    main_title_color,
    main_description_color,
    font_heading,
    font_body,
    shop_config,
    updated_at
  ) VALUES (
    p_business_id,
    p_branding ->> 'logo_url',
    p_branding ->> 'background_image_url',
    p_branding ->> 'primary_color',
    p_branding ->> 'background_color',
    p_branding ->> 'card_bg_color',
    p_branding ->> 'text_color',
    p_branding ->> 'muted_color',
    p_branding ->> 'caption_color',
    p_branding ->> 'overlay_color',
    p_branding ->> 'header_color',
    p_branding ->> 'header_title_color',
    p_branding ->> 'header_description_color',
    p_branding ->> 'main_title_color',
    p_branding ->> 'main_description_color',
    p_branding ->> 'font_heading',
    p_branding ->> 'font_body',
    v_shop_config,
    v_now
  )
  ON CONFLICT (business_id) DO UPDATE SET
    logo_url = EXCLUDED.logo_url,
    background_image_url = EXCLUDED.background_image_url,
    primary_color = EXCLUDED.primary_color,
    background_color = EXCLUDED.background_color,
    card_bg_color = EXCLUDED.card_bg_color,
    text_color = EXCLUDED.text_color,
    muted_color = EXCLUDED.muted_color,
    caption_color = EXCLUDED.caption_color,
    overlay_color = EXCLUDED.overlay_color,
    header_color = EXCLUDED.header_color,
    header_title_color = EXCLUDED.header_title_color,
    header_description_color = EXCLUDED.header_description_color,
    main_title_color = EXCLUDED.main_title_color,
    main_description_color = EXCLUDED.main_description_color,
    font_heading = EXCLUDED.font_heading,
    font_body = EXCLUDED.font_body,
    shop_config = coalesce(EXCLUDED.shop_config, public.branding.shop_config),
    updated_at = v_now;

  -- ── Bio ────────────────────────────────────────────────────────────────
  IF v_profile_count = 0 THEN
    IF v_bio_slug = '' THEN
      RAISE EXCEPTION 'demo_invalid:bio slug obligatorio';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.bio_profiles bp
      WHERE bp.slug = v_bio_slug
        AND bp.business_id <> p_business_id
    ) THEN
      RAISE EXCEPTION 'bio_slug_taken';
    END IF;

    BEGIN
      INSERT INTO public.bio_profiles (
        business_id,
        admin_email,
        slug,
        name,
        avatar_url,
        bg_type,
        bg_image_url,
        primary_color,
        text_styles,
        updated_at
      ) VALUES (
        p_business_id,
        v_admin_email,
        v_bio_slug,
        v_business.name,
        p_bio ->> 'avatar_url',
        'image',
        p_bio ->> 'bg_image_url',
        v_bio_primary,
        public.demo_bio_text_styles('{}'::jsonb, v_heading_stack, v_body_stack),
        v_now
      );
      v_bio_created := true;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'bio_slug_taken';
    END;
  ELSE
    FOR v_profile IN
      SELECT bp.id, bp.text_styles
      FROM public.bio_profiles bp
      WHERE bp.business_id = p_business_id
    LOOP
      UPDATE public.bio_profiles bp
      SET avatar_url = p_bio ->> 'avatar_url',
          bg_image_url = p_bio ->> 'bg_image_url',
          bg_type = 'image',
          primary_color = v_bio_primary,
          text_styles = public.demo_bio_text_styles(v_profile.text_styles, v_heading_stack, v_body_stack),
          updated_at = v_now
      WHERE bp.id = v_profile.id
        AND bp.business_id = p_business_id;
      v_bio_updated := v_bio_updated + 1;
    END LOOP;
  END IF;

  -- ── Productos demo ────────────────────────────────────────────────────
  FOREACH v_product IN ARRAY (
    SELECT array_agg(e.value ORDER BY (e.value ->> 'demo_key'))
    FROM jsonb_array_elements(p_products) AS e(value)
  ) LOOP
    v_product_key := v_product ->> 'demo_key';
    v_product_idx := (right(v_product_key, 1))::integer - 1;
    v_product_price := (v_product ->> 'price')::numeric;
    v_product_images := CASE
      WHEN jsonb_typeof(v_product -> 'images') = 'array' THEN v_product -> 'images'
      ELSE '[]'::jsonb
    END;

    SELECT sp.id, sp.deleted_at
      INTO v_product_row
    FROM public.shop_products sp
    WHERE sp.business_id = p_business_id
      AND sp.demo_key = v_product_key
    FOR UPDATE;
    v_products_found := FOUND;

    IF NOT v_products_found THEN
      INSERT INTO public.shop_products (
        business_id,
        demo_key,
        name,
        description,
        price,
        image,
        images,
        is_active,
        sort_order
      ) VALUES (
        p_business_id,
        v_product_key,
        btrim(v_product ->> 'name'),
        coalesce(v_product ->> 'description', ''),
        v_product_price,
        v_product ->> 'image',
        v_product_images,
        true,
        1000 + v_product_idx
      );
      v_products_created := v_products_created + 1;
    ELSIF v_product_row.deleted_at IS NOT NULL THEN
      -- Un demo en papelera se conserva y no se restaura ni duplica.
      v_products_skipped := v_products_skipped + 1;
    ELSE
      UPDATE public.shop_products sp
      SET name = btrim(v_product ->> 'name'),
          description = coalesce(v_product ->> 'description', ''),
          price = v_product_price,
          image = v_product ->> 'image',
          images = v_product_images,
          sort_order = 1000 + v_product_idx
      WHERE sp.id = v_product_row.id
        AND sp.business_id = p_business_id;
      v_products_updated := v_products_updated + 1;
    END IF;
  END LOOP;

  -- ── Servicios de Planes (preserva manuales con landing_plan_index NULL) ─
  DELETE FROM public.services s
  WHERE s.business_id = p_business_id
    AND s.landing_plan_index IS NOT NULL
    AND NOT (s.landing_plan_index = ANY (v_desired_indexes));
  GET DIAGNOSTICS v_services_deleted = ROW_COUNT;

  FOREACH v_service IN ARRAY (
    SELECT coalesce(array_agg(e.value ORDER BY (e.value ->> 'index')), ARRAY[]::jsonb[])
    FROM jsonb_array_elements(p_services) AS e(value)
  ) LOOP
    v_service_index := (v_service ->> 'index')::integer;
    v_service_price := (v_service ->> 'price')::numeric;
    v_service_sort := coalesce((v_service ->> 'sort_order')::integer, 1000 + v_service_index);

    SELECT s.id
      INTO v_service_row
    FROM public.services s
    WHERE s.business_id = p_business_id
      AND s.landing_plan_index = v_service_index
    FOR UPDATE;
    v_services_found := FOUND;

    IF v_services_found THEN
      UPDATE public.services s
      SET name = btrim(v_service ->> 'name'),
          description = coalesce(v_service ->> 'description', ''),
          price = v_service_price,
          image_url = CASE
            WHEN jsonb_typeof(v_service -> 'image_url') = 'string'
              THEN nullif(btrim(v_service ->> 'image_url'), '')
            ELSE NULL
          END,
          pack = CASE
            WHEN jsonb_typeof(v_service -> 'pack') = 'object' THEN v_service -> 'pack'
            ELSE NULL
          END,
          sort_order = v_service_sort
      WHERE s.id = v_service_row.id
        AND s.business_id = p_business_id;
      v_services_updated := v_services_updated + 1;
    ELSE
      INSERT INTO public.services (
        business_id,
        landing_plan_index,
        name,
        description,
        price,
        image_url,
        pack,
        sort_order,
        currency,
        is_active
      ) VALUES (
        p_business_id,
        v_service_index,
        btrim(v_service ->> 'name'),
        coalesce(v_service ->> 'description', ''),
        v_service_price,
        CASE
          WHEN jsonb_typeof(v_service -> 'image_url') = 'string'
            THEN nullif(btrim(v_service ->> 'image_url'), '')
          ELSE NULL
        END,
        CASE
          WHEN jsonb_typeof(v_service -> 'pack') = 'object' THEN v_service -> 'pack'
          ELSE NULL
        END,
        v_service_sort,
        'ARS',
        true
      );
      v_services_created := v_services_created + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'landing_id', v_landing_id,
    'landing_created', v_landing_created,
    'landing_slug', v_landing_slug,
    'overwritten', v_overwrite_required,
    'bio_created', v_bio_created,
    'bio_updated', v_bio_updated,
    'products', jsonb_build_object(
      'created', v_products_created,
      'updated', v_products_updated,
      'skipped_deleted', v_products_skipped
    ),
    'services', jsonb_build_object(
      'created', v_services_created,
      'updated', v_services_updated,
      'deleted', v_services_deleted
    )
  );
END;
$function$;

-- Solo service_role puede invocar la RPC y los helpers internos.
REVOKE ALL ON FUNCTION public.demo_image_url_ok(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_color_ok(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_font_ok(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_bio_text_styles(jsonb, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_extract_image_urls(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_has_foreign_images(jsonb, jsonb) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.apply_demo_template(uuid, text, jsonb, jsonb, jsonb, jsonb, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_demo_template(uuid, text, jsonb, jsonb, jsonb, jsonb, jsonb, boolean)
  TO service_role;
