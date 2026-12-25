-- Los productos demo de la Tienda se identifican por una clave estable
-- (demo-1, demo-2, demo-3). Los productos propios siguen con demo_key NULL.
ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS demo_key text;

ALTER TABLE public.shop_products
  DROP CONSTRAINT IF EXISTS shop_products_demo_key_check;

ALTER TABLE public.shop_products
  ADD CONSTRAINT shop_products_demo_key_check
  CHECK (demo_key IS NULL OR demo_key IN ('demo-1', 'demo-2', 'demo-3'));

CREATE UNIQUE INDEX IF NOT EXISTS shop_products_business_demo_key_idx
  ON public.shop_products (business_id, demo_key)
  WHERE demo_key IS NOT NULL;

COMMENT ON COLUMN public.shop_products.demo_key IS
  'Clave de producto demo (demo-1..demo-3). NULL = producto propio del negocio.';
