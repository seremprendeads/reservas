-- ============================================================================
-- Hallazgo 1: shop_order_items no validaba producto/negocio ni cantidad.
--
-- El checkout publico inserta el pedido y sus items directo con la anon key.
-- La policy solo comprobaba business_id, modulo shop y que el pedido fuera del
-- mismo negocio. No comprobaba que el product_id perteneciera a ese negocio ni
-- que quantity fuera positiva, y no impedia insertar items despues de crear la
-- preferencia de Mercado Pago. El webhook confiaba en esos items para descontar
-- stock, asi que se podia descontar stock de otro negocio o inflar stock con
-- cantidades negativas.
--
-- Esta migracion es defensiva y tolerante al drift conocido entre el repo y la
-- base real:
--   * business_id puede existir o no en shop_order_items.
--   * preference_id puede existir o no en shop_orders (la funcion que lo lee
--     usa to_jsonb, asi que no falla si la columna no esta).
--   * Las policies viejas se eliminan por nombre y, ademas, con un barrido de
--     cualquier policy de escritura para anon/authenticated/public.
--
-- No toca DELETE: el borrado de pedidos sigue usando ON DELETE CASCADE y no se
-- agrega ningun trigger de DELETE.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. business_id en shop_order_items, con backfill desde shop_orders.
-- ---------------------------------------------------------------------------
ALTER TABLE public.shop_order_items
  ADD COLUMN IF NOT EXISTS business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE;

-- Se quita el trigger antes del backfill para que la migracion sea re-ejecutable
-- aunque haya filas historicas de pedidos ya aprobados. Se vuelve a crear abajo.
DROP TRIGGER IF EXISTS validate_shop_order_item ON public.shop_order_items;

-- El pedido es la fuente de verdad: se corrige tanto el NULL inicial como
-- cualquier business_id historico que no coincida con su pedido.
UPDATE public.shop_order_items i
SET business_id = o.business_id
FROM public.shop_orders o
WHERE i.order_id = o.id
  AND i.business_id IS DISTINCT FROM o.business_id;

-- Si quedan items sin negocio (pedidos huerfanos), no se fuerza NOT NULL: se
-- avisa y se sigue. La policy y el trigger igual bloquean las filas nuevas sin
-- negocio; las viejas quedan inaccesibles hasta limpiarlas a mano.
DO $$
DECLARE
  filas_sin_negocio integer;
BEGIN
  SELECT count(*) INTO filas_sin_negocio
  FROM public.shop_order_items
  WHERE business_id IS NULL;

  IF filas_sin_negocio > 0 THEN
    RAISE WARNING
      'shop_order_items tiene % filas sin business_id; NO se aplica NOT NULL. Limpiar huerfanos y volver a correr la migracion.',
      filas_sin_negocio;
  ELSE
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'shop_order_items'
        AND column_name = 'business_id'
        AND is_nullable = 'YES'
    ) THEN
      ALTER TABLE public.shop_order_items ALTER COLUMN business_id SET NOT NULL;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_shop_order_items_business
  ON public.shop_order_items(business_id);

-- ---------------------------------------------------------------------------
-- 2. Cantidad estrictamente positiva. Se agrega NOT VALID para no romper la
--    migracion si hay filas historicas invalidas; las filas nuevas siempre se
--    validan. Si no hay filas invalidas, se valida tambien el historico.
-- ---------------------------------------------------------------------------
ALTER TABLE public.shop_order_items
  DROP CONSTRAINT IF EXISTS shop_order_items_quantity_positive;

ALTER TABLE public.shop_order_items
  ADD CONSTRAINT shop_order_items_quantity_positive CHECK (quantity > 0) NOT VALID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.shop_order_items
    WHERE quantity IS NULL OR quantity <= 0
  ) THEN
    RAISE WARNING
      'shop_order_items tiene filas historicas con quantity <= 0; la constraint queda NOT VALID y solo bloquea filas nuevas';
  ELSE
    ALTER TABLE public.shop_order_items
      VALIDATE CONSTRAINT shop_order_items_quantity_positive;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Helpers de pertenencia y estado del pedido.
-- ---------------------------------------------------------------------------

-- Ya existe en 20260928010000, pero esa migracion figura como pendiente en
-- produccion. Se vuelve a crear para que la policy nueva no dependa de eso.
CREATE OR REPLACE FUNCTION public.order_belongs_to_business(p_order_id uuid, p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_orders o
    WHERE o.id = p_order_id
      AND o.business_id = p_business_id
  );
$$;

CREATE OR REPLACE FUNCTION public.product_belongs_to_business(p_product_id uuid, p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_products p
    WHERE p.id = p_product_id
      AND p.business_id = p_business_id
  );
$$;

-- Un pedido acepta items nuevos solo mientras sigue pendiente y todavia no se
-- creo la preferencia de Mercado Pago. Se lee preference_id con to_jsonb para
-- tolerar que la columna no exista en alguna base con drift.
CREATE OR REPLACE FUNCTION public.order_accepts_new_items(p_order_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_orders o
    WHERE o.id = p_order_id
      AND o.payment_status = 'pending'
      AND (to_jsonb(o) ->> 'preference_id') IS NULL
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Limpieza de policies de escritura incompatibles con el aislamiento.
--    La policy de service_role se recrea abajo con su definicion canonica.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anon manage shop_order_items" ON public.shop_order_items;
DROP POLICY IF EXISTS "Anon write shop_order_items" ON public.shop_order_items;
DROP POLICY IF EXISTS "Anon insert shop_order_items" ON public.shop_order_items;
DROP POLICY IF EXISTS "Admin all shop_order_items" ON public.shop_order_items;

-- Barrido de cualquier otra policy de escritura heredada que le de INSERT,
-- UPDATE o DELETE a anon, authenticated o public. service_role queda intacto.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'shop_order_items'
      AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
      AND roles && ARRAY['anon', 'authenticated', 'public']::name[]
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.shop_order_items',
      r.policyname
    );
  END LOOP;
END $$;

ALTER TABLE public.shop_order_items ENABLE ROW LEVEL SECURITY;

-- El checkout solo necesita INSERT. Aunque quede una policy vieja, anon no
-- puede reescribir ni borrar items.
REVOKE UPDATE, DELETE ON public.shop_order_items FROM anon, authenticated;

-- Se recrea la policy canonica de service_role por si en produccion quedo una
-- version vieja sin TO service_role (el barrido de arriba elimina las publicas).
DROP POLICY IF EXISTS "Service role manages shop_order_items" ON public.shop_order_items;

CREATE POLICY "Service role manages shop_order_items" ON public.shop_order_items
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Unica escritura anon permitida: INSERT de items de un pedido propio, del
-- mismo negocio, con producto del negocio, cantidad positiva y pedido todavia
-- sin preferencia de pago.
CREATE POLICY "Anon insert shop_order_items" ON public.shop_order_items
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    business_id IS NOT NULL
    AND quantity > 0
    AND public.business_has_module(business_id, 'shop')
    AND public.order_belongs_to_business(order_id, business_id)
    AND public.product_belongs_to_business(product_id, business_id)
    AND public.order_accepts_new_items(order_id)
  );

-- ---------------------------------------------------------------------------
-- 5. Trigger de validacion para INSERT y UPDATE. No hay trigger de DELETE,
--    para no interferir con ON DELETE CASCADE.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_shop_order_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.business_id IS NULL THEN
    RAISE EXCEPTION 'shop_order_items.business_id es obligatorio';
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'shop_order_items.quantity debe ser mayor a cero';
  END IF;

  IF NOT public.order_belongs_to_business(NEW.order_id, NEW.business_id) THEN
    RAISE EXCEPTION 'El pedido no pertenece al negocio del item';
  END IF;

  IF NOT public.product_belongs_to_business(NEW.product_id, NEW.business_id) THEN
    RAISE EXCEPTION 'El producto no pertenece al negocio del item';
  END IF;

  IF NOT public.order_accepts_new_items(NEW.order_id) THEN
    RAISE EXCEPTION 'El pedido ya fue procesado y no acepta nuevos items';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_shop_order_item ON public.shop_order_items;

CREATE TRIGGER validate_shop_order_item
  BEFORE INSERT OR UPDATE ON public.shop_order_items
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_shop_order_item();

-- ---------------------------------------------------------------------------
-- 6. decrement_stock: cantidades positivas, negocio correcto en el movimiento
--    y defensa extra contra productos de otro negocio.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decrement_stock(
  p_product_id uuid,
  p_quantity integer,
  p_reference text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_stock integer;
  product_business_id uuid;
  reference_business_id uuid;
  has_movement_business boolean;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RETURN FALSE;
  END IF;

  SELECT p.stock, p.business_id
  INTO current_stock, product_business_id
  FROM public.shop_products p
  WHERE p.id = p_product_id
  FOR UPDATE;

  IF current_stock IS NULL OR product_business_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Si la referencia es el id de un pedido de tienda, el producto tiene que
  -- ser del mismo negocio. Si la referencia no es un UUID o no matchea ningun
  -- pedido (otro uso futuro), no se bloquea.
  IF p_reference IS NOT NULL
     AND p_reference ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  THEN
    SELECT o.business_id
    INTO reference_business_id
    FROM public.shop_orders o
    WHERE o.id = p_reference::uuid;

    IF reference_business_id IS NOT NULL
       AND reference_business_id <> product_business_id THEN
      RETURN FALSE;
    END IF;
  END IF;

  IF current_stock < p_quantity THEN
    RETURN FALSE;
  END IF;

  UPDATE public.shop_products
  SET stock = stock - p_quantity
  WHERE id = p_product_id;

  SELECT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.inventory_movements'::regclass
      AND attname = 'business_id'
      AND NOT attisdropped
  ) INTO has_movement_business;

  IF has_movement_business THEN
    EXECUTE
      'INSERT INTO public.inventory_movements (product_id, business_id, quantity, type, reference)
       VALUES ($1, $2, $3, $4, $5)'
    USING p_product_id, product_business_id, -p_quantity, 'sale', p_reference;
  ELSE
    EXECUTE
      'INSERT INTO public.inventory_movements (product_id, quantity, type, reference)
       VALUES ($1, $2, $3, $4)'
    USING p_product_id, -p_quantity, 'sale', p_reference;
  END IF;

  RETURN TRUE;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Permisos. Los helpers de la policy los ejecuta el rol que hace el INSERT;
--    decrement_stock queda solo para service_role.
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.order_belongs_to_business(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.order_belongs_to_business(uuid, uuid)
  TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.product_belongs_to_business(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_belongs_to_business(uuid, uuid)
  TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.order_accepts_new_items(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.order_accepts_new_items(uuid)
  TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.validate_shop_order_item() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_shop_order_item()
  TO anon, authenticated, service_role;

-- Nota operativa: si se vuelve a correr 20261002110000, ese barrido revoca
-- EXECUTE de toda funcion SECURITY DEFINER que no este en su allowlist. Hay que
-- agregar ahi product_belongs_to_business y order_accepts_new_items, o la
-- policy de INSERT de shop_order_items deja de funcionar para anon.

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'decrement_stock'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', r.sig);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

-- ============================================================================
-- VERIFICACION (solo lectura, ejecutar DESPUES de aplicar; no se ejecuta aca)
--
--   SELECT policyname, cmd, roles, qual, with_check
--   FROM pg_policies
--   WHERE schemaname = 'public' AND tablename = 'shop_order_items';
--   -- esperado: solo "Anon insert shop_order_items" (INSERT) y la de service_role.
--
--   SELECT conname, pg_get_constraintdef(oid), convalidated
--   FROM pg_constraint
--   WHERE conrelid = 'public.shop_order_items'::regclass;
--
--   SELECT tgname FROM pg_trigger
--   WHERE tgrelid = 'public.shop_order_items'::regclass AND NOT tgisinternal;
--   -- esperado: validate_shop_order_item (sin trigger de DELETE).
--
--   SELECT
--     has_function_privilege('anon', 'public.decrement_stock(uuid,integer,text)', 'EXECUTE') AS anon_decrement,
--     has_function_privilege('anon', 'public.product_belongs_to_business(uuid,uuid)', 'EXECUTE') AS anon_product_check,
--     has_function_privilege('anon', 'public.order_accepts_new_items(uuid)', 'EXECUTE') AS anon_order_check;
--   -- esperado: false, true, true.
--
--   SELECT count(*) AS items_producto_ajeno
--   FROM public.shop_order_items i
--   JOIN public.shop_orders o ON o.id = i.order_id
--   JOIN public.shop_products p ON p.id = i.product_id
--   WHERE p.business_id IS DISTINCT FROM o.business_id;
--   -- esperado: 0. Si da > 0, hay datos historicos del vector y hay que revisarlos.
-- ============================================================================
