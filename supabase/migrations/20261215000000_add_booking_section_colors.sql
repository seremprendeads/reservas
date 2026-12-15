ALTER TABLE branding
  ADD COLUMN IF NOT EXISTS header_title_color text,
  ADD COLUMN IF NOT EXISTS header_description_color text,
  ADD COLUMN IF NOT EXISTS main_title_color text,
  ADD COLUMN IF NOT EXISTS main_description_color text;
