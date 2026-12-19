-- Tipografías del branding para Reservas y Tienda.
-- Defaults equivalentes a los que ya usaba el CSS global (Newsreader/Inter)
-- para no cambiar el aspecto de los negocios existentes.

ALTER TABLE public.branding
  ADD COLUMN IF NOT EXISTS font_heading text NOT NULL DEFAULT 'Newsreader';

ALTER TABLE public.branding
  ADD COLUMN IF NOT EXISTS font_body text NOT NULL DEFAULT 'Inter';
