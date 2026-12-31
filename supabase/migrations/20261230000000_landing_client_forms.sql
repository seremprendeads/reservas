-- ============================================================================
-- Persistencia del "Formulario para generar la web con IA" por negocio.
--
-- Antes el formulario solo se guardaba en localStorage del navegador, así que
-- no viajaba en los backups ni al restaurar el setup en otro negocio. Ahora
-- tiene una fila por negocio, accesible solo desde el backend (service_role):
-- el panel la lee/guarda vía admin-manage-landing y los backups la exportan
-- y restauran junto con el resto de la configuración.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.landing_client_forms (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.landing_client_forms ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.landing_client_forms FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.landing_client_forms TO service_role;

DROP POLICY IF EXISTS "Service role manages landing_client_forms" ON public.landing_client_forms;
CREATE POLICY "Service role manages landing_client_forms"
  ON public.landing_client_forms
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
