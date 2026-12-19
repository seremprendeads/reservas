-- ============================================================================
-- Limpieza puntual de branding y shop_config ya guardados.
--
-- Las Edge Functions admin-update-branding y admin-update-shop-config ahora
-- sanitizan todo antes de escribir, pero los valores guardados antes de ese
-- cambio siguen en la base. Esta migracion aplica la misma politica a las filas
-- existentes:
--   - elimina claves peligrosas (__proto__, constructor, prototype);
--   - descarta URLs no seguras (javascript:, data:, file:, etc.);
--   - descarta colores invalidos;
--   - limita profundidad, cantidad de claves/items y largo de textos;
--   - normaliza opacidades y el intervalo del popup social.
--
-- Es idempotente: correrla dos veces no cambia nada la segunda vez.
-- Usa to_jsonb + SQL dinamico para tolerar el drift conocido entre el repo y
-- la base real (columnas que pueden faltar).
-- ============================================================================

CREATE OR REPLACE FUNCTION public._tmp_safe_shop_url(p_value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT
    p_value IS NOT NULL
    AND (
      p_value = ''
      OR (
        p_value !~ '[[:cntrl:]\\]'
        AND p_value ~* '^(https?://|/|#)'
        AND p_value !~ '^//'
      )
    );
$$;

CREATE OR REPLACE FUNCTION public._tmp_safe_shop_color(p_value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT
    p_value IS NOT NULL
    AND (
      p_value ~ '^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$'
      OR p_value ~* '^(rgb|rgba|hsl|hsla)\([0-9a-zA-Z.% ,/+-]+\)$'
      OR p_value ~ '^[a-zA-Z]{3,24}$'
    );
$$;

CREATE OR REPLACE FUNCTION public._tmp_sanitize_shop_value(
  p_value jsonb,
  p_key text,
  p_parent_key text,
  p_depth integer,
  OUT o_keep boolean,
  OUT o_value jsonb
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
  v_type text;
  v_key text;
  v_child jsonb;
  v_item jsonb;
  v_text text;
  v_result jsonb;
  v_count integer := 0;
  v_child_keep boolean;
  v_child_value jsonb;
  v_limit integer;
BEGIN
  o_keep := true;
  o_value := NULL;

  IF p_value IS NULL THEN
    RETURN;
  END IF;

  IF p_depth > 6 THEN
    o_keep := false;
    RETURN;
  END IF;

  v_type := jsonb_typeof(p_value);

  IF v_type = 'object' THEN
    v_result := '{}'::jsonb;
    FOR v_key, v_child IN SELECT key, value FROM jsonb_each(p_value) LOOP
      IF v_key IN ('__proto__', 'constructor', 'prototype') THEN
        CONTINUE;
      END IF;
      IF v_count >= 100 THEN
        EXIT;
      END IF;
      v_count := v_count + 1;
      SELECT s.o_keep, s.o_value
        INTO v_child_keep, v_child_value
        FROM public._tmp_sanitize_shop_value(v_child, v_key, p_key, p_depth + 1) AS s;
      IF v_child_keep THEN
        v_result := v_result || jsonb_build_object(v_key, v_child_value);
      END IF;
    END LOOP;
    o_value := v_result;
    RETURN;
  END IF;

  IF v_type = 'array' THEN
    v_result := '[]'::jsonb;
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_value) LOOP
      IF v_count >= 100 THEN
        EXIT;
      END IF;
      v_count := v_count + 1;
      SELECT s.o_keep, s.o_value
        INTO v_child_keep, v_child_value
        FROM public._tmp_sanitize_shop_value(v_item, p_key, p_parent_key, p_depth + 1) AS s;
      IF v_child_keep THEN
        v_result := v_result || jsonb_build_array(v_child_value);
      END IF;
    END LOOP;
    o_value := v_result;
    RETURN;
  END IF;

  IF v_type = 'string' THEN
    v_text := p_value #>> '{}';

    IF p_key = 'url' OR p_key LIKE '%\_url' ESCAPE '\' THEN
      IF NOT public._tmp_safe_shop_url(v_text) THEN
        o_keep := false;
        RETURN;
      END IF;
      o_value := p_value;
      RETURN;
    END IF;

    IF (p_parent_key = 'colors' AND p_key IN (
          'primary', 'primary_hover', 'primary_light', 'background',
          'card_bg', 'text', 'text_muted', 'border'
        ))
       OR p_key LIKE '%color%'
       OR p_key IN ('gradient_from', 'gradient_to')
    THEN
      IF NOT public._tmp_safe_shop_color(v_text) THEN
        o_keep := false;
        RETURN;
      END IF;
      o_value := p_value;
      RETURN;
    END IF;

    v_limit := CASE
      WHEN p_key = 'text' THEN 300
      WHEN p_key = 'button_text' THEN 80
      WHEN p_key = 'title' THEN 200
      WHEN p_key = 'subtitle' THEN 300
      WHEN p_key = 'description' THEN 1000
      WHEN p_key IN ('id', 'name', 'product', 'location', 'time_ago') THEN 200
      ELSE 2000
    END;

    v_text := left(regexp_replace(v_text, '[[:cntrl:]]', '', 'g'), v_limit);
    o_value := to_jsonb(v_text);
    RETURN;
  END IF;

  IF v_type = 'number' THEN
    IF p_key = 'overlay_opacity' THEN
      o_value := to_jsonb(least(100, greatest(0, round((p_value #>> '{}')::numeric))));
    ELSIF p_key = 'interval_seconds' THEN
      o_value := to_jsonb(least(3600, greatest(1, round((p_value #>> '{}')::numeric))));
    ELSE
      o_value := p_value;
    END IF;
    RETURN;
  END IF;

  IF v_type = 'boolean' OR v_type = 'null' THEN
    o_value := p_value;
    RETURN;
  END IF;

  o_keep := false;
END;
$$;

DO $$
DECLARE
  r RECORD;
  v_row jsonb;
  v_sets text[];
  v_sql text;
  v_col text;
  v_text text;
  v_keep boolean;
  v_value jsonb;
  v_defaults jsonb := jsonb_build_object(
    'primary_color', '#059669',
    'background_color', '#111827',
    'card_bg_color', '#1f2937',
    'text_color', '#ffffff',
    'muted_color', '#e6e6e6',
    'caption_color', '#e6e6e6',
    'overlay_color', '#111827',
    'header_color', '#1f2937',
    'header_title_color', '#ffffff',
    'header_description_color', '#e6e6e6',
    'main_title_color', '#ffffff',
    'main_description_color', '#e6e6e6'
  );
  v_color_cols text[] := ARRAY[
    'primary_color', 'background_color', 'card_bg_color', 'text_color',
    'muted_color', 'caption_color', 'overlay_color', 'header_color',
    'header_title_color', 'header_description_color', 'main_title_color',
    'main_description_color'
  ];
BEGIN
  FOR r IN SELECT * FROM public.branding LOOP
    v_row := to_jsonb(r);
    v_sets := ARRAY[]::text[];

    IF v_row ? 'logo_url' THEN
      v_text := v_row ->> 'logo_url';
      IF v_text IS NOT NULL AND v_text <> '' AND NOT public._tmp_safe_shop_url(v_text) THEN
        v_sets := array_append(v_sets, 'logo_url = ''''');
      END IF;
    END IF;

    IF v_row ? 'background_image_url' THEN
      v_text := v_row ->> 'background_image_url';
      IF v_text IS NOT NULL AND v_text <> '' AND NOT public._tmp_safe_shop_url(v_text) THEN
        v_sets := array_append(v_sets, 'background_image_url = ''''');
      END IF;
    END IF;

    FOREACH v_col IN ARRAY v_color_cols LOOP
      IF v_row ? v_col THEN
        v_text := v_row ->> v_col;
        IF v_text IS NOT NULL AND v_text <> '' AND NOT public._tmp_safe_shop_color(v_text) THEN
          IF v_defaults ? v_col THEN
            v_sets := array_append(v_sets, format('%I = %L', v_col, v_defaults ->> v_col));
          ELSE
            v_sets := array_append(v_sets, format('%I = NULL', v_col));
          END IF;
        END IF;
      END IF;
    END LOOP;

    FOREACH v_col IN ARRAY ARRAY['title', 'subtitle'] LOOP
      IF v_row ? v_col AND v_row ->> v_col IS NOT NULL THEN
        v_text := left(
          regexp_replace(v_row ->> v_col, '[[:cntrl:]]', '', 'g'),
          CASE WHEN v_col = 'title' THEN 120 ELSE 200 END
        );
        IF v_text IS DISTINCT FROM v_row ->> v_col THEN
          v_sets := array_append(v_sets, format('%I = %L', v_col, v_text));
        END IF;
      END IF;
    END LOOP;

    IF v_row ? 'bg_opacity' THEN
      IF jsonb_typeof(v_row -> 'bg_opacity') = 'number' THEN
        v_sets := array_append(v_sets, format(
          'bg_opacity = %s',
          least(100, greatest(0, round((v_row ->> 'bg_opacity')::numeric)))
        ));
      ELSE
        v_sets := array_append(v_sets, 'bg_opacity = 80');
      END IF;
    END IF;

    IF v_row ? 'header_opacity' THEN
      IF jsonb_typeof(v_row -> 'header_opacity') = 'number' THEN
        v_sets := array_append(v_sets, format(
          'header_opacity = %s',
          least(100, greatest(0, round((v_row ->> 'header_opacity')::numeric)))
        ));
      ELSE
        v_sets := array_append(v_sets, 'header_opacity = 26');
      END IF;
    END IF;

    IF v_row ? 'logo_shape' THEN
      v_text := v_row ->> 'logo_shape';
      IF v_text IS NULL OR v_text NOT IN ('circle', 'square') THEN
        v_sets := array_append(v_sets, 'logo_shape = ''circle''');
      END IF;
    END IF;

    IF v_row ? 'shop_config' AND jsonb_typeof(v_row -> 'shop_config') <> 'null' THEN
      SELECT s.o_keep, s.o_value
        INTO v_keep, v_value
        FROM public._tmp_sanitize_shop_value(v_row -> 'shop_config', '', '', 0) AS s;

      IF v_keep AND (v_value IS NULL OR jsonb_typeof(v_value) = 'object') THEN
        IF v_value IS DISTINCT FROM v_row -> 'shop_config' THEN
          v_sets := array_append(v_sets, format('shop_config = %L::jsonb', v_value::text));
        END IF;
      ELSE
        v_sets := array_append(v_sets, 'shop_config = NULL');
      END IF;
    END IF;

    IF cardinality(v_sets) > 0 THEN
      v_sql := format(
        'UPDATE public.branding SET %s WHERE business_id = %L',
        array_to_string(v_sets, ', '),
        r.business_id
      );
      EXECUTE v_sql;
    END IF;
  END LOOP;
END $$;

DROP FUNCTION IF EXISTS public._tmp_sanitize_shop_value(jsonb, text, text, integer);
DROP FUNCTION IF EXISTS public._tmp_safe_shop_url(text);
DROP FUNCTION IF EXISTS public._tmp_safe_shop_color(text);

-- ============================================================================
-- VERIFICACION (solo lectura, ejecutar DESPUES de aplicar):
--
--   SELECT count(*) FROM public.branding
--   WHERE shop_config::text ~ '(__proto__|constructor|prototype)';
--   -- esperado: 0
--
--   SELECT count(*) FROM public.branding
--   WHERE shop_config::text ~* '(javascript|vbscript|data|file|blob|about):';
--   -- esperado: 0
--
--   SELECT count(*) FROM public.branding
--   WHERE logo_url ~* '^(javascript|data|vbscript|file|blob|about):'
--      OR background_image_url ~* '^(javascript|data|vbscript|file|blob|about):';
--   -- esperado: 0
-- ============================================================================
