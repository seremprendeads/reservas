-- Vincula los servicios creados desde la sección Planes de la landing para
-- poder actualizarlos/eliminarlos sin tocar los servicios cargados a mano.
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS landing_plan_index integer;

CREATE UNIQUE INDEX IF NOT EXISTS services_business_landing_plan_idx
  ON public.services (business_id, landing_plan_index)
  WHERE landing_plan_index IS NOT NULL;

COMMENT ON COLUMN public.services.landing_plan_index IS
  'Posición del plan en la landing que originó este servicio (NULL = servicio manual).';
