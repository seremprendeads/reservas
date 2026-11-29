-- ============================================================================
-- Proteccion de unicidad para landing_pages.slug.
--
-- Contexto: admin-manage-landing ahora deriva el slug del negocio autenticado
-- y rechaza slugs reservados/ajenos, pero la base tambien debe impedir dos
-- landings con el mismo slug. El repo solo versiona un indice NO unico
-- (idx_landing_pages_slug), y landing_pages no tiene CREATE TABLE versionado:
-- hay drift conocido entre el repo y la base real.
--
-- NO APLICAR SIN EJECUTAR EL PREFLIGHT. Esta migracion aborta si la tabla o
-- la columna no existen, si hay slugs duplicados o si una landing usa el slug
-- de otro negocio. No intenta limpiar datos.
--
-- PREFLIGHT (solo lectura):
--
--   1) Tabla/columna:
--      SELECT to_regclass('public.landing_pages');
--      SELECT column_name FROM information_schema.columns
--      WHERE table_schema = 'public' AND table_name = 'landing_pages'
--        AND column_name = 'slug';
--
--   2) Duplicados que bloquearian el indice:
--      SELECT slug, count(*) AS total
--      FROM public.landing_pages
--      GROUP BY slug
--      HAVING count(*) > 1
--      ORDER BY total DESC, slug;
--
--   3) Colisiones entre landing y slug de negocio (la migracion aborta si existen):
--      SELECT l.slug, l.business_id, b.id AS business_id_colision
--      FROM public.landing_pages l
--      JOIN public.businesses b
--        ON b.slug = l.slug AND b.id <> l.business_id;
--
--   4) Indices existentes sobre landing_pages:
--      SELECT indexname, indexdef
--      FROM pg_indexes
--      WHERE schemaname = 'public' AND tablename = 'landing_pages';
--      Si ya existe un UNIQUE global sobre (slug), esta migracion es un no-op
--      funcional y puede omitirse.
--
--   5) Slugs reservados que ya existan como negocio (revisar manualmente):
--      SELECT id, slug FROM public.businesses
--      WHERE slug IN (
--        'bioweblink', 'admin', 'master-admin', 'create-business',
--        'bookingclient-administracion-bio', 'reservas', 'tienda', 'bio',
--        'landing', 'privacidad', 'cookies', 'condiciones', 'invite',
--        'api', 'assets', 'static', '_next', 'favicon.ico', 'robots.txt',
--        'sitemap.xml', 'www', 'app', 'login', 'register', 'dashboard'
--      );
-- ============================================================================

DO $$
DECLARE
  v_duplicados integer;
  v_colisiones integer;
BEGIN
  IF to_regclass('public.landing_pages') IS NULL THEN
    RAISE EXCEPTION 'No existe public.landing_pages. Abortando migracion.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'landing_pages'
      AND column_name = 'slug'
  ) THEN
    RAISE EXCEPTION 'No existe public.landing_pages.slug. Abortando migracion.';
  END IF;

  SELECT count(*) INTO v_duplicados
  FROM (
    SELECT slug
    FROM public.landing_pages
    GROUP BY slug
    HAVING count(*) > 1
  ) duplicados;

  IF v_duplicados > 0 THEN
    RAISE EXCEPTION
      'Hay % slugs duplicados en public.landing_pages. Resolver el preflight antes de aplicar.',
      v_duplicados;
  END IF;

  SELECT count(*) INTO v_colisiones
  FROM public.landing_pages l
  JOIN public.businesses b
    ON b.slug = l.slug
   AND b.id <> l.business_id;

  IF v_colisiones > 0 THEN
    RAISE EXCEPTION
      'Hay % landings que usan el slug de otro negocio. Resolver el preflight antes de aplicar.',
      v_colisiones;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS landing_pages_slug_global_unique
  ON public.landing_pages (slug);

COMMENT ON INDEX public.landing_pages_slug_global_unique IS
  'Impide dos landings publicadas/borradores con el mismo slug global.';
