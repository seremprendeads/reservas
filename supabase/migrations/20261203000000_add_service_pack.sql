-- Pack opcional por servicio (servicios incluidos, total y colores).
-- Se guarda como JSON para no crear una tabla nueva:
--   {
--     "features": [{ "icon": "CheckCircle", "text": "Masaje relajante", "price": "$ 20000" }],
--     "total": "$ 64000",
--     "bg_color": "#fff5fa",
--     "text_color": "#545454",
--     "button_color": "#9d4edd"
--   }
ALTER TABLE services ADD COLUMN IF NOT EXISTS pack JSONB;

COMMENT ON COLUMN services.pack IS 'Pack opcional del servicio: servicios incluidos, total y colores de la tarjeta de reservas.';
