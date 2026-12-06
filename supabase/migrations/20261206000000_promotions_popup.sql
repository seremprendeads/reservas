-- ============================================================================
-- PROMOCIONES EN EL POPUP DEL SITIO WEB
--
-- Igual que "show_in_bio", pero para el popup de marketing de la landing:
-- el popup muestra la imagen de la promoción y el código para copiar (sin
-- botón de compra). Solo una promoción por negocio puede estar en el popup a
-- la vez; eso se controla desde la Edge Function admin-manage-promotions.
--
-- La tabla sigue sin policies para anon/authenticated: el popup público lee la
-- promoción a través de la Edge Function public-popup-promotion (service_role),
-- que devuelve únicamente los datos que se muestran al visitante.
-- ============================================================================

ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS show_in_popup boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_promotions_popup
  ON public.promotions (business_id)
  WHERE show_in_popup;

NOTIFY pgrst, 'reload schema';
