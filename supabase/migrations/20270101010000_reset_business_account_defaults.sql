-- ============================================================================
-- Reset completo de la cuenta de un negocio (solo service_role).
--
-- Deja la cuenta en estado "virgen": borra todo el contenido y la configuración
-- de los módulos, pedidos, reservas y movimientos, y vuelve branding, settings
-- y configuración general a sus valores iniciales.
--
-- Conserva la identidad y el acceso: businesses (nombre, slug, plan, trial,
-- logo, límites y dominio propio), admin_users, master_admins,
-- payment_providers, custom_domains, invite_tokens y support_tickets.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.reset_business_account(
  p_business_id uuid,
  p_admin_email text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_business record;
  v_admin_email text;
  v_admin_avatar text := '';
  v_profile_logo text := '';
  v_now timestamptz := now();
  v_count integer := 0;
  v_deleted jsonb := '{}'::jsonb;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('reset_business_account', 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('demo_business:' || p_business_id::text, 0));

  SELECT b.id, b.name, b.logo_url
    INTO v_business
  FROM public.businesses b
  WHERE b.id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'reset_invalid:negocio no encontrado';
  END IF;

  v_admin_email := btrim(coalesce(p_admin_email, ''));
  IF v_admin_email = '' OR char_length(v_admin_email) > 254 THEN
    RAISE EXCEPTION 'reset_invalid:admin_email';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.business_id = p_business_id
      AND lower(a.email) = lower(v_admin_email)
  ) THEN
    RAISE EXCEPTION 'admin_invalid';
  END IF;

  SELECT coalesce(a.avatar_url, '')
    INTO v_admin_avatar
  FROM public.admin_users a
  WHERE a.business_id = p_business_id
    AND lower(a.email) = lower(v_admin_email)
  LIMIT 1;

  v_profile_logo := coalesce(
    nullif(btrim(v_business.logo_url), ''),
    nullif(btrim(v_admin_avatar), ''),
    ''
  );

  DELETE FROM public.landing_client_forms
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('landing_client_forms', v_count);

  DELETE FROM public.landing_pages
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('landing_pages', v_count);

  DELETE FROM public.bio_profiles
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('bio_profiles', v_count);

  DELETE FROM public.shop_order_items
  WHERE business_id = p_business_id
     OR order_id IN (
       SELECT o.id
       FROM public.shop_orders o
       WHERE o.business_id = p_business_id
     );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('shop_order_items', v_count);

  DELETE FROM public.shop_orders
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('shop_orders', v_count);

  DELETE FROM public.inventory_movements
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('inventory_movements', v_count);

  DELETE FROM public.shop_products
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('shop_products', v_count);

  DELETE FROM public.shop_categories
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('shop_categories', v_count);

  DELETE FROM public.bookings
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('bookings', v_count);

  DELETE FROM public.waiting_list
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('waiting_list', v_count);

  DELETE FROM public.booking_counter
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('booking_counter', v_count);

  DELETE FROM public.blocked_dates
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('blocked_dates', v_count);

  DELETE FROM public.availability_settings
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('availability_settings', v_count);

  DELETE FROM public.promotions
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('promotions', v_count);

  DELETE FROM public.services
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('services', v_count);

  DELETE FROM public.business_legal_info
  WHERE business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('business_legal_info', v_count);

  DELETE FROM public.settings
  WHERE business_id = p_business_id;
  DELETE FROM public.branding
  WHERE business_id = p_business_id;

  UPDATE public.businesses
  SET timezone = 'America/Argentina/Buenos_Aires',
      currency = 'ARS',
      language = 'es',
      updated_at = v_now
  WHERE id = p_business_id;

  INSERT INTO public.settings (
    business_id,
    price,
    currency,
    slot_duration_minutes
  ) VALUES (
    p_business_id,
    0,
    'ARS',
    30
  );

  INSERT INTO public.branding (
    business_id,
    logo_url,
    title,
    subtitle,
    primary_color,
    background_color,
    card_bg_color,
    text_color,
    muted_color,
    caption_color,
    updated_at
  ) VALUES (
    p_business_id,
    v_profile_logo,
    v_business.name,
    'Implementación digital para servicios',
    '#059669',
    '#111827',
    '#1f2937',
    '#ffffff',
    '#e6e6e6',
    '#e6e6e6',
    v_now
  );

  RETURN jsonb_build_object(
    'success', true,
    'business_id', p_business_id,
    'deleted', v_deleted,
    'defaults_restored', jsonb_build_object(
      'branding', true,
      'settings', true,
      'business_config', true,
      'profile_logo_preserved', v_profile_logo <> ''
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.reset_business_account(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_business_account(uuid, text)
  TO service_role;
