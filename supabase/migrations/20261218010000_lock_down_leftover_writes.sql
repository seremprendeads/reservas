-- ============================================================================
-- Cierre de escrituras anon que quedaron vivas en produccion.
--
-- 1. Storage: el frontend ya sube todo por admin-storage-upload (service_role).
--    Quedaban dos policies viejas que permitian INSERT directo con la anon key:
--      - "Anon insert shop-images scoped"
--      - "Public Insert avatars"
--    Se eliminan. La lectura publica sigue igual.
--
-- 2. Tablas publicas: el unico uso legitimo de escritura anon es el checkout
--    publico (bookings, waiting_list, bio_stats, shop_orders, shop_order_items).
--    Todo lo demas lo escriben Edge Functions con service_role. Se revocan los
--    grants de INSERT/UPDATE/DELETE que quedaron de las policies viejas y se
--    vuelve a otorgar solo INSERT en las cinco tablas publicas.
--
-- Es idempotente: se puede correr mas de una vez.
-- ============================================================================

DROP POLICY IF EXISTS "Anon insert shop-images scoped" ON storage.objects;
DROP POLICY IF EXISTS "Public Insert avatars" ON storage.objects;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format(
      'REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated, public',
      r.tablename
    );
  END LOOP;
END $$;

GRANT INSERT ON public.bookings TO anon, authenticated;
GRANT INSERT ON public.waiting_list TO anon, authenticated;
GRANT INSERT ON public.bio_stats TO anon, authenticated;
GRANT INSERT ON public.shop_orders TO anon, authenticated;
GRANT INSERT ON public.shop_order_items TO anon, authenticated;

-- ============================================================================
-- VERIFICACION (solo lectura, ejecutar DESPUES de aplicar):
--
--   SELECT tablename, privilege_type, grantee
--   FROM information_schema.role_table_grants
--   WHERE table_schema = 'public'
--     AND grantee IN ('anon', 'authenticated', 'public')
--     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE')
--   ORDER BY tablename, privilege_type;
--   -- esperado: solo INSERT en bookings, waiting_list, bio_stats,
--   --           shop_orders y shop_order_items.
--
--   SELECT policyname, cmd, roles
--   FROM pg_policies
--   WHERE schemaname = 'storage' AND tablename = 'objects'
--     AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
--   ORDER BY policyname;
--   -- esperado: solo la de service_role.
-- ============================================================================
