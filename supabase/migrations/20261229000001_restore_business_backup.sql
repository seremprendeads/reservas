-- ============================================================================
-- Restauración atómica de un backup completo (solo setup).
--
-- Restaura en el negocio destino:
--   1. businesses (timezone, currency, language)
--   2. branding
--   3. business_legal_info
--   4. services
--   5. availability_settings
--   6. settings
--   7. bio_profiles + bio_links
--   8. landing_pages
--   9. shop_categories + shop_products
--  10. promotions
--
-- No restaura datos operativos ni credenciales: reservas, waiting_list,
-- booking_counter, blocked_dates, pedidos, movimientos de inventario, stats de
-- Bio, equipo/usuarios admin, payment_providers ni feature_flags.
--
-- Los productos actuales de la tienda pasan a la papelera (soft-delete) para
-- conservar el historial de pedidos. Las promociones se reemplazan y arrancan
-- con uses_count = 0. Los slugs de Bio y landing se recalculan para no chocar
-- con otros negocios.
--
-- Solo service_role puede invocar esta función (la llama la Edge Function
-- admin-restore-backup, que valida y sanea el backup).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.restore_unique_slug(p_kind text, p_base text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_base text := lower(btrim(coalesce(p_base, '')));
  v_candidate text;
  v_i integer := 1;
BEGIN
  v_base := regexp_replace(v_base, '[^a-z0-9-]', '', 'g');
  v_base := regexp_replace(v_base, '-+', '-', 'g');
  v_base := btrim(v_base, '-');
  IF v_base = '' THEN
    v_base := 'negocio';
  END IF;
  v_base := left(v_base, 120);

  LOOP
    v_candidate := CASE
      WHEN v_i = 1 THEN left(v_base, 120)
      ELSE left(v_base, 110) || '-' || v_i::text
    END;

    IF p_kind = 'bio' THEN
      IF NOT EXISTS (SELECT 1 FROM public.bio_profiles bp WHERE bp.slug = v_candidate) THEN
        RETURN v_candidate;
      END IF;
    ELSIF p_kind = 'landing' THEN
      IF NOT EXISTS (SELECT 1 FROM public.landing_pages lp WHERE lp.slug = v_candidate) THEN
        RETURN v_candidate;
      END IF;
    ELSE
      RAISE EXCEPTION 'restore_invalid:tipo de slug';
    END IF;

    v_i := v_i + 1;
    IF v_i > 200 THEN
      RAISE EXCEPTION 'restore_slug_exhausted';
    END IF;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.restore_business_backup(
  p_business_id uuid,
  p_admin_email text,
  p_payload jsonb,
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
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_row jsonb;
  v_biz_json jsonb;
  v_item record;
  v_old_id text;
  v_new_id uuid;
  v_profile_id uuid;
  v_category_id uuid;
  v_slug text;
  v_profile_map jsonb := '{}'::jsonb;
  v_category_map jsonb := '{}'::jsonb;
  v_product_limit integer;
  v_incoming_active integer := 0;

  v_restored jsonb := '{}'::jsonb;
  v_services integer := 0;
  v_availability integer := 0;
  v_settings integer := 0;
  v_profiles integer := 0;
  v_links integer := 0;
  v_links_skipped integer := 0;
  v_landings integer := 0;
  v_categories integer := 0;
  v_products integer := 0;
  v_promotions integer := 0;
  v_branding boolean := false;
  v_legal boolean := false;
  v_business_updated boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('restore_business_backup', 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('demo_business:' || p_business_id::text, 0));

  SELECT b.id, b.slug, b.product_limit
    INTO v_business
  FROM public.businesses b
  WHERE b.id = p_business_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'restore_invalid:negocio no encontrado';
  END IF;

  v_admin_email := btrim(coalesce(p_admin_email, ''));
  IF v_admin_email = '' OR char_length(v_admin_email) > 254 THEN
    RAISE EXCEPTION 'admin_invalid';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.business_id = p_business_id
      AND lower(a.email) = lower(v_admin_email)
  ) THEN
    RAISE EXCEPTION 'admin_invalid';
  END IF;

  IF NOT coalesce(p_confirm_overwrite, false) THEN
    RAISE EXCEPTION 'overwrite_confirmation_required';
  END IF;

  IF jsonb_typeof(v_payload) <> 'object' THEN
    RAISE EXCEPTION 'restore_invalid:payload';
  END IF;

  -- ── Configuración general del negocio (sin tocar identidad ni plan) ──
  IF jsonb_typeof(v_payload -> 'business') = 'object' THEN
    v_biz_json := v_payload -> 'business';
    UPDATE public.businesses b
    SET timezone = CASE
          WHEN jsonb_typeof(v_biz_json -> 'timezone') = 'string'
           AND char_length(btrim(v_biz_json ->> 'timezone')) BETWEEN 1 AND 100
            THEN btrim(v_biz_json ->> 'timezone')
          ELSE b.timezone
        END,
        currency = CASE
          WHEN jsonb_typeof(v_biz_json -> 'currency') = 'string'
           AND char_length(btrim(v_biz_json ->> 'currency')) BETWEEN 1 AND 10
            THEN btrim(v_biz_json ->> 'currency')
          ELSE b.currency
        END,
        language = CASE
          WHEN jsonb_typeof(v_biz_json -> 'language') = 'string'
           AND char_length(btrim(v_biz_json ->> 'language')) BETWEEN 1 AND 10
            THEN btrim(v_biz_json ->> 'language')
          ELSE b.language
        END,
        updated_at = v_now
    WHERE b.id = p_business_id;
    v_business_updated := true;
  END IF;

  -- ── Branding ──────────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'branding') = 'object' THEN
    v_row := v_payload -> 'branding';
    INSERT INTO public.branding (
      business_id,
      logo_url,
      logo_shape,
      title,
      subtitle,
      primary_color,
      background_color,
      card_bg_color,
      text_color,
      muted_color,
      caption_color,
      background_image_url,
      bg_opacity,
      overlay_color,
      header_color,
      header_opacity,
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
      coalesce(v_row ->> 'logo_url', ''),
      CASE WHEN v_row ->> 'logo_shape' = 'square' THEN 'square' ELSE 'circle' END,
      coalesce(v_row ->> 'title', ''),
      coalesce(v_row ->> 'subtitle', ''),
      coalesce(v_row ->> 'primary_color', '#059669'),
      coalesce(v_row ->> 'background_color', '#111827'),
      coalesce(v_row ->> 'card_bg_color', '#1f2937'),
      coalesce(v_row ->> 'text_color', '#ffffff'),
      coalesce(v_row ->> 'muted_color', '#e6e6e6'),
      coalesce(v_row ->> 'caption_color', '#e6e6e6'),
      coalesce(v_row ->> 'background_image_url', ''),
      CASE
        WHEN jsonb_typeof(v_row -> 'bg_opacity') = 'number'
          THEN least(100, greatest(0, round((v_row ->> 'bg_opacity')::numeric)))::integer
        ELSE 80
      END,
      coalesce(v_row ->> 'overlay_color', '#111827'),
      coalesce(v_row ->> 'header_color', '#1f2937'),
      CASE
        WHEN jsonb_typeof(v_row -> 'header_opacity') = 'number'
          THEN least(100, greatest(0, round((v_row ->> 'header_opacity')::numeric)))::integer
        ELSE 26
      END,
      coalesce(v_row ->> 'header_title_color', '#ffffff'),
      coalesce(v_row ->> 'header_description_color', '#e6e6e6'),
      coalesce(v_row ->> 'main_title_color', '#ffffff'),
      coalesce(v_row ->> 'main_description_color', '#e6e6e6'),
      coalesce(nullif(v_row ->> 'font_heading', ''), 'Newsreader'),
      coalesce(nullif(v_row ->> 'font_body', ''), 'Inter'),
      CASE
        WHEN jsonb_typeof(v_row -> 'shop_config') = 'object' THEN v_row -> 'shop_config'
        ELSE NULL
      END,
      v_now
    )
    ON CONFLICT (business_id) DO UPDATE SET
      logo_url = EXCLUDED.logo_url,
      logo_shape = EXCLUDED.logo_shape,
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      primary_color = EXCLUDED.primary_color,
      background_color = EXCLUDED.background_color,
      card_bg_color = EXCLUDED.card_bg_color,
      text_color = EXCLUDED.text_color,
      muted_color = EXCLUDED.muted_color,
      caption_color = EXCLUDED.caption_color,
      background_image_url = EXCLUDED.background_image_url,
      bg_opacity = EXCLUDED.bg_opacity,
      overlay_color = EXCLUDED.overlay_color,
      header_color = EXCLUDED.header_color,
      header_opacity = EXCLUDED.header_opacity,
      header_title_color = EXCLUDED.header_title_color,
      header_description_color = EXCLUDED.header_description_color,
      main_title_color = EXCLUDED.main_title_color,
      main_description_color = EXCLUDED.main_description_color,
      font_heading = EXCLUDED.font_heading,
      font_body = EXCLUDED.font_body,
      shop_config = EXCLUDED.shop_config,
      updated_at = v_now;
    v_branding := true;
  END IF;

  -- ── Datos legales ─────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'legal_info') = 'object' THEN
    v_row := v_payload -> 'legal_info';
    INSERT INTO public.business_legal_info (
      business_id,
      legal_name,
      tax_id,
      address,
      city,
      province,
      country,
      contact_email,
      phone,
      updated_at
    ) VALUES (
      p_business_id,
      nullif(btrim(coalesce(v_row ->> 'legal_name', '')), ''),
      nullif(btrim(coalesce(v_row ->> 'tax_id', '')), ''),
      nullif(btrim(coalesce(v_row ->> 'address', '')), ''),
      nullif(btrim(coalesce(v_row ->> 'city', '')), ''),
      nullif(btrim(coalesce(v_row ->> 'province', '')), ''),
      nullif(btrim(coalesce(v_row ->> 'country', '')), ''),
      nullif(lower(btrim(coalesce(v_row ->> 'contact_email', ''))), ''),
      nullif(btrim(coalesce(v_row ->> 'phone', '')), ''),
      v_now
    )
    ON CONFLICT (business_id) DO UPDATE SET
      legal_name = EXCLUDED.legal_name,
      tax_id = EXCLUDED.tax_id,
      address = EXCLUDED.address,
      city = EXCLUDED.city,
      province = EXCLUDED.province,
      country = EXCLUDED.country,
      contact_email = EXCLUDED.contact_email,
      phone = EXCLUDED.phone,
      updated_at = v_now;
    v_legal := true;
  END IF;

  -- ── Servicios ─────────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'services') = 'array' THEN
    DELETE FROM public.services s WHERE s.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data, ordinality
      FROM jsonb_array_elements(v_payload -> 'services') WITH ORDINALITY AS t(value, ordinality)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object'
         OR btrim(coalesce(v_row ->> 'name', '')) = '' THEN
        RAISE EXCEPTION 'restore_invalid:servicio';
      END IF;

      INSERT INTO public.services (
        business_id,
        name,
        description,
        price,
        currency,
        duration_minutes,
        image_url,
        is_active,
        sort_order,
        landing_plan_index,
        pack,
        created_at
      ) VALUES (
        p_business_id,
        left(btrim(v_row ->> 'name'), 200),
        coalesce(v_row ->> 'description', ''),
        coalesce((v_row ->> 'price')::numeric, 0),
        coalesce(nullif(btrim(v_row ->> 'currency'), ''), 'ARS'),
        coalesce((v_row ->> 'duration_minutes')::integer, 60),
        nullif(btrim(coalesce(v_row ->> 'image_url', '')), ''),
        coalesce((v_row ->> 'is_active')::boolean, true),
        coalesce((v_row ->> 'sort_order')::integer, v_item.ordinality::integer),
        CASE
          WHEN jsonb_typeof(v_row -> 'landing_plan_index') = 'number'
            THEN (v_row ->> 'landing_plan_index')::integer
          ELSE NULL
        END,
        CASE
          WHEN jsonb_typeof(v_row -> 'pack') = 'object' THEN v_row -> 'pack'
          ELSE NULL
        END,
        v_now
      );
      v_services := v_services + 1;
    END LOOP;

    v_restored := v_restored || jsonb_build_object('services', v_services);
  END IF;

  -- ── Disponibilidad ────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'availability_settings') = 'array'
     AND jsonb_array_length(v_payload -> 'availability_settings') > 0 THEN
    DELETE FROM public.availability_settings a WHERE a.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data
      FROM jsonb_array_elements(v_payload -> 'availability_settings') AS t(value)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object'
         OR coalesce(v_row ->> 'day_of_week', '') !~ '^[0-6]$'
         OR btrim(coalesce(v_row ->> 'start_time', '')) = ''
         OR btrim(coalesce(v_row ->> 'end_time', '')) = '' THEN
        RAISE EXCEPTION 'restore_invalid:disponibilidad';
      END IF;

      INSERT INTO public.availability_settings (
        business_id,
        day_of_week,
        start_time,
        end_time,
        slot_duration_minutes,
        is_active,
        created_at
      ) VALUES (
        p_business_id,
        (v_row ->> 'day_of_week')::integer,
        (v_row ->> 'start_time')::time,
        (v_row ->> 'end_time')::time,
        coalesce((v_row ->> 'slot_duration_minutes')::integer, 60),
        coalesce((v_row ->> 'is_active')::boolean, true),
        v_now
      );
      v_availability := v_availability + 1;
    END LOOP;

    v_restored := v_restored || jsonb_build_object('availability_settings', v_availability);
  END IF;

  -- ── Settings de reservas ──────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'settings') = 'array'
     AND jsonb_array_length(v_payload -> 'settings') > 0 THEN
    DELETE FROM public.settings s WHERE s.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data
      FROM jsonb_array_elements(v_payload -> 'settings') AS t(value)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object' THEN
        RAISE EXCEPTION 'restore_invalid:settings';
      END IF;

      INSERT INTO public.settings (
        business_id,
        price,
        currency,
        slot_duration_minutes
      ) VALUES (
        p_business_id,
        coalesce((v_row ->> 'price')::numeric, 0),
        coalesce(nullif(btrim(v_row ->> 'currency'), ''), 'ARS'),
        coalesce((v_row ->> 'slot_duration_minutes')::integer, 60)
      );
      v_settings := v_settings + 1;
    END LOOP;

    v_restored := v_restored || jsonb_build_object('settings', v_settings);
  END IF;

  -- ── Bio: perfiles + links ─────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'bio_profiles') = 'array' THEN
    DELETE FROM public.bio_profiles bp WHERE bp.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data
      FROM jsonb_array_elements(v_payload -> 'bio_profiles') AS t(value)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object' THEN
        RAISE EXCEPTION 'restore_invalid:bio';
      END IF;

      v_old_id := coalesce(v_row ->> 'source_id', v_row ->> 'id');
      v_slug := public.restore_unique_slug('bio', v_business.slug);

      INSERT INTO public.bio_profiles (
        business_id,
        admin_email,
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
        text_styles,
        bg_type,
        bg_solid_color,
        bg_gradient_from,
        bg_gradient_to,
        bg_image_url,
        bg_position,
        bg_opacity,
        bg_overlay_color,
        button_style,
        button_shadow,
        is_active,
        created_at,
        updated_at
      ) VALUES (
        p_business_id,
        v_admin_email,
        v_slug,
        coalesce(v_row ->> 'name', ''),
        coalesce(v_row ->> 'description', ''),
        nullif(btrim(coalesce(v_row ->> 'avatar_url', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'city', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'whatsapp', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'email', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'website', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_instagram', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_tiktok', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_facebook', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_youtube', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_twitter', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_linkedin', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'social_icon_color', '')), ''),
        coalesce(nullif(btrim(v_row ->> 'primary_color'), ''), '#059669'),
        nullif(btrim(coalesce(v_row ->> 'title_color', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'description_color', '')), ''),
        CASE
          WHEN jsonb_typeof(v_row -> 'text_styles') = 'object' THEN v_row -> 'text_styles'
          ELSE '{}'::jsonb
        END,
        CASE
          WHEN v_row ->> 'bg_type' IN ('solid', 'gradient', 'image') THEN v_row ->> 'bg_type'
          ELSE 'solid'
        END,
        coalesce(nullif(btrim(v_row ->> 'bg_solid_color'), ''), '#ffffff'),
        coalesce(nullif(btrim(v_row ->> 'bg_gradient_from'), ''), '#f0fdf4'),
        coalesce(nullif(btrim(v_row ->> 'bg_gradient_to'), ''), '#dcfce7'),
        nullif(btrim(coalesce(v_row ->> 'bg_image_url', '')), ''),
        CASE
          WHEN v_row ->> 'bg_position' IN (
            '0% 0%', '50% 0%', '100% 0%',
            '0% 50%', '50% 50%', '100% 50%',
            '0% 100%', '50% 100%', '100% 100%'
          ) THEN v_row ->> 'bg_position'
          ELSE '50% 50%'
        END,
        CASE
          WHEN jsonb_typeof(v_row -> 'bg_opacity') = 'number'
            THEN least(100, greatest(0, round((v_row ->> 'bg_opacity')::numeric)))::integer
          ELSE 0
        END,
        coalesce(nullif(btrim(v_row ->> 'bg_overlay_color'), ''), '#000000'),
        CASE
          WHEN v_row ->> 'button_style' IN ('rounded', 'pill', 'square') THEN v_row ->> 'button_style'
          ELSE 'rounded'
        END,
        coalesce((v_row ->> 'button_shadow')::boolean, true),
        coalesce((v_row ->> 'is_active')::boolean, true),
        v_now,
        v_now
      )
      RETURNING id INTO v_new_id;

      IF v_old_id IS NOT NULL AND v_old_id <> '' THEN
        v_profile_map := v_profile_map || jsonb_build_object(v_old_id, v_new_id::text);
      END IF;
      v_profiles := v_profiles + 1;
    END LOOP;

    IF jsonb_typeof(v_payload -> 'bio_links') = 'array' THEN
      FOR v_item IN
        SELECT value AS row_data
        FROM jsonb_array_elements(v_payload -> 'bio_links') AS t(value)
      LOOP
        v_row := v_item.row_data;
        CONTINUE WHEN jsonb_typeof(v_row) <> 'object';

        v_old_id := coalesce(v_row ->> 'source_profile_id', '');
        IF v_old_id = '' OR NOT (v_profile_map ? v_old_id) THEN
          v_links_skipped := v_links_skipped + 1;
          CONTINUE;
        END IF;

        IF btrim(coalesce(v_row ->> 'title', '')) = ''
           OR btrim(coalesce(v_row ->> 'url', '')) = '' THEN
          v_links_skipped := v_links_skipped + 1;
          CONTINUE;
        END IF;

        v_profile_id := (v_profile_map ->> v_old_id)::uuid;
        INSERT INTO public.bio_links (
          profile_id,
          title,
          url,
          icon,
          color,
          is_active,
          sort_order,
          created_at
        ) VALUES (
          v_profile_id,
          left(btrim(v_row ->> 'title'), 200),
          left(btrim(v_row ->> 'url'), 2048),
          coalesce(nullif(btrim(v_row ->> 'icon'), ''), 'link'),
          nullif(btrim(coalesce(v_row ->> 'color', '')), ''),
          coalesce((v_row ->> 'is_active')::boolean, true),
          coalesce((v_row ->> 'sort_order')::integer, 0),
          v_now
        );
        v_links := v_links + 1;
      END LOOP;
    END IF;

    v_restored := v_restored
      || jsonb_build_object('bio_profiles', v_profiles, 'bio_links', v_links);
    IF v_links_skipped > 0 THEN
      v_restored := v_restored || jsonb_build_object('bio_links_skipped', v_links_skipped);
    END IF;
  END IF;

  -- ── Landing pages ─────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'landing_pages') = 'array' THEN
    DELETE FROM public.landing_pages lp WHERE lp.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data, ordinality
      FROM jsonb_array_elements(v_payload -> 'landing_pages') WITH ORDINALITY AS t(value, ordinality)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object' THEN
        RAISE EXCEPTION 'restore_invalid:landing';
      END IF;

      IF v_item.ordinality = 1 THEN
        IF EXISTS (
          SELECT 1
          FROM public.landing_pages lp
          WHERE lp.slug = v_business.slug
            AND lp.business_id <> p_business_id
        ) THEN
          RAISE EXCEPTION 'landing_slug_taken';
        END IF;
        v_slug := v_business.slug;
      ELSE
        v_slug := public.restore_unique_slug('landing', v_business.slug);
      END IF;

      INSERT INTO public.landing_pages (
        business_id,
        slug,
        template,
        sections,
        theme,
        status,
        visible_sections,
        logo_url,
        seo,
        created_at,
        updated_at
      ) VALUES (
        p_business_id,
        v_slug,
        coalesce(nullif(v_row ->> 'template', ''), 'creative'),
        CASE
          WHEN jsonb_typeof(v_row -> 'sections') = 'object' THEN v_row -> 'sections'
          ELSE '{}'::jsonb
        END,
        CASE
          WHEN jsonb_typeof(v_row -> 'theme') = 'object' THEN v_row -> 'theme'
          ELSE '{}'::jsonb
        END,
        CASE WHEN v_row ->> 'status' = 'draft' THEN 'draft' ELSE 'published' END,
        CASE
          WHEN jsonb_typeof(v_row -> 'visible_sections') = 'array' THEN v_row -> 'visible_sections'
          ELSE '[]'::jsonb
        END,
        nullif(btrim(coalesce(v_row ->> 'logo_url', '')), ''),
        CASE
          WHEN jsonb_typeof(v_row -> 'seo') = 'object' THEN v_row -> 'seo'
          ELSE '{}'::jsonb
        END,
        v_now,
        v_now
      );
      v_landings := v_landings + 1;
    END LOOP;

    v_restored := v_restored || jsonb_build_object('landing_pages', v_landings);
  END IF;

  -- ── Tienda: categorías + productos ────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'shop') = 'object' THEN
    -- Soft-delete de productos propios: conserva pedidos e historial.
    -- Se limpia demo_key para no chocar con el índice único de demos.
    UPDATE public.shop_products sp
    SET is_active = false,
        deleted_at = coalesce(sp.deleted_at, v_now),
        demo_key = NULL
    WHERE sp.business_id = p_business_id;

    SELECT count(*)
      INTO v_incoming_active
    FROM jsonb_array_elements(coalesce(v_payload #> '{shop,products}', '[]'::jsonb)) AS e(value)
    WHERE jsonb_typeof(e.value) = 'object'
      AND coalesce((e.value ->> 'is_active')::boolean, true) = true
      AND nullif(e.value ->> 'deleted_at', '') IS NULL;

    v_product_limit := coalesce(v_business.product_limit, 12);
    IF v_product_limit < 0 THEN
      v_product_limit := 12;
    END IF;
    IF v_incoming_active > v_product_limit THEN
      RAISE EXCEPTION 'product_limit_exceeded:%', v_product_limit;
    END IF;

    DELETE FROM public.shop_categories sc WHERE sc.business_id = p_business_id;

    IF jsonb_typeof(v_payload #> '{shop,categories}') = 'array' THEN
      FOR v_item IN
        SELECT value AS row_data, ordinality
        FROM jsonb_array_elements(v_payload #> '{shop,categories}') WITH ORDINALITY AS t(value, ordinality)
      LOOP
        v_row := v_item.row_data;
        IF jsonb_typeof(v_row) <> 'object'
           OR btrim(coalesce(v_row ->> 'name', '')) = '' THEN
          RAISE EXCEPTION 'restore_invalid:categoria';
        END IF;

        v_old_id := coalesce(v_row ->> 'source_id', v_row ->> 'id');
        INSERT INTO public.shop_categories (
          business_id,
          name,
          description,
          sort_order,
          created_at
        ) VALUES (
          p_business_id,
          left(btrim(v_row ->> 'name'), 200),
          nullif(btrim(coalesce(v_row ->> 'description', '')), ''),
          coalesce((v_row ->> 'sort_order')::integer, 0),
          v_now
        )
        RETURNING id INTO v_new_id;

        IF v_old_id IS NOT NULL AND v_old_id <> '' THEN
          v_category_map := v_category_map || jsonb_build_object(v_old_id, v_new_id::text);
        END IF;
        v_categories := v_categories + 1;
      END LOOP;
    END IF;

    IF jsonb_typeof(v_payload #> '{shop,products}') = 'array' THEN
      FOR v_item IN
        SELECT value AS row_data, ordinality
        FROM jsonb_array_elements(v_payload #> '{shop,products}') WITH ORDINALITY AS t(value, ordinality)
      LOOP
        v_row := v_item.row_data;
        IF jsonb_typeof(v_row) <> 'object'
           OR btrim(coalesce(v_row ->> 'name', '')) = '' THEN
          RAISE EXCEPTION 'restore_invalid:producto';
        END IF;

        v_old_id := coalesce(v_row ->> 'source_category_id', '');
        v_category_id := CASE
          WHEN v_old_id <> '' AND (v_category_map ? v_old_id)
            THEN (v_category_map ->> v_old_id)::uuid
          ELSE NULL
        END;

        INSERT INTO public.shop_products (
          business_id,
          name,
          description,
          price,
          currency,
          category_id,
          image,
          images,
          stock,
          sku,
          is_active,
          featured,
          sort_order,
          sizes,
          deleted_at,
          demo_key,
          created_at
        ) VALUES (
          p_business_id,
          left(btrim(v_row ->> 'name'), 300),
          coalesce(v_row ->> 'description', ''),
          coalesce((v_row ->> 'price')::numeric, 0),
          coalesce(nullif(btrim(v_row ->> 'currency'), ''), 'ARS'),
          v_category_id,
          nullif(btrim(coalesce(v_row ->> 'image', '')), ''),
          CASE
            WHEN jsonb_typeof(v_row -> 'images') = 'array' THEN v_row -> 'images'
            ELSE '[]'::jsonb
          END,
          coalesce((v_row ->> 'stock')::integer, 0),
          nullif(btrim(coalesce(v_row ->> 'sku', '')), ''),
          coalesce((v_row ->> 'is_active')::boolean, true),
          coalesce((v_row ->> 'featured')::boolean, false),
          coalesce((v_row ->> 'sort_order')::integer, v_item.ordinality::integer),
          CASE
            WHEN jsonb_typeof(v_row -> 'sizes') = 'array' THEN v_row -> 'sizes'
            ELSE '[]'::jsonb
          END,
          CASE
            WHEN nullif(v_row ->> 'deleted_at', '') IS NOT NULL
              THEN (v_row ->> 'deleted_at')::timestamptz
            ELSE NULL
          END,
          CASE
            WHEN v_row ->> 'demo_key' IN ('demo-1', 'demo-2', 'demo-3') THEN v_row ->> 'demo_key'
            ELSE NULL
          END,
          v_now
        );
        v_products := v_products + 1;
      END LOOP;
    END IF;

    v_restored := v_restored
      || jsonb_build_object('shop_categories', v_categories, 'shop_products', v_products);
  END IF;

  -- ── Promociones ───────────────────────────────────────────────────────
  IF jsonb_typeof(v_payload -> 'promotions') = 'array' THEN
    DELETE FROM public.promotions pr WHERE pr.business_id = p_business_id;

    FOR v_item IN
      SELECT value AS row_data
      FROM jsonb_array_elements(v_payload -> 'promotions') AS t(value)
    LOOP
      v_row := v_item.row_data;
      IF jsonb_typeof(v_row) <> 'object'
         OR btrim(coalesce(v_row ->> 'name', '')) = ''
         OR btrim(coalesce(v_row ->> 'code', '')) = '' THEN
        RAISE EXCEPTION 'restore_invalid:promocion';
      END IF;

      BEGIN
        INSERT INTO public.promotions (
          business_id,
          name,
          code,
          description,
          image_url,
          discount_type,
          discount_value,
          applies_to,
          min_amount,
          max_uses,
          uses_count,
          starts_at,
          ends_at,
          is_active,
          show_in_bio,
          show_in_popup,
          bio_label,
          created_at,
          updated_at
        ) VALUES (
          p_business_id,
          left(btrim(v_row ->> 'name'), 80),
          upper(left(btrim(v_row ->> 'code'), 30)),
          nullif(v_row ->> 'description', ''),
          nullif(btrim(coalesce(v_row ->> 'image_url', '')), ''),
          v_row ->> 'discount_type',
          coalesce((v_row ->> 'discount_value')::numeric, 0),
          coalesce(nullif(v_row ->> 'applies_to', ''), 'both'),
          coalesce((v_row ->> 'min_amount')::numeric, 0),
          CASE
            WHEN jsonb_typeof(v_row -> 'max_uses') = 'number'
              THEN (v_row ->> 'max_uses')::integer
            ELSE NULL
          END,
          0,
          CASE
            WHEN nullif(v_row ->> 'starts_at', '') IS NOT NULL
              THEN (v_row ->> 'starts_at')::timestamptz
            ELSE NULL
          END,
          CASE
            WHEN nullif(v_row ->> 'ends_at', '') IS NOT NULL
              THEN (v_row ->> 'ends_at')::timestamptz
            ELSE NULL
          END,
          coalesce((v_row ->> 'is_active')::boolean, true),
          coalesce((v_row ->> 'show_in_bio')::boolean, false),
          coalesce((v_row ->> 'show_in_popup')::boolean, false),
          nullif(v_row ->> 'bio_label', ''),
          v_now,
          v_now
        );
      EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'promotion_code_duplicate';
      END;

      v_promotions := v_promotions + 1;
    END LOOP;

    v_restored := v_restored || jsonb_build_object('promotions', v_promotions);
  END IF;

  v_restored := v_restored || jsonb_build_object(
    'business', v_business_updated,
    'branding', v_branding,
    'legal_info', v_legal
  );

  RETURN jsonb_build_object(
    'success', true,
    'business_id', p_business_id,
    'restored', v_restored
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.restore_unique_slug(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.restore_business_backup(uuid, text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_business_backup(uuid, text, jsonb, boolean) TO service_role;
