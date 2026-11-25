-- ============================================================================
-- Hallazgo 3: el INSERT anon de shop_orders no restringia payment_status.
--
-- La policy solo validaba business_id y el modulo shop, asi que cualquiera con
-- la anon key podia insertar un pedido directo con payment_status = 'approved'
-- y hacerlo pasar por pagado sin pasar por Mercado Pago.
--
-- Se conservan las condiciones actuales y se agrega payment_status = 'pending'.
-- Pasar a 'approved' sigue siendo exclusivo de create-shop-payment y
-- mercadopago-webhook (service_role, que no pasa por esta policy).
-- ============================================================================

DROP POLICY IF EXISTS "Anon insert shop_orders" ON public.shop_orders;

CREATE POLICY "Anon insert shop_orders" ON public.shop_orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    business_id IS NOT NULL
    AND public.business_has_module(business_id, 'shop')
    AND payment_status = 'pending'
  );
