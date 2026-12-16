# Prompt para generar una plantilla JSON profesional

## Cómo usarlo

1. Copiá todo el texto de este archivo.
2. Completá los campos de la sección **DATOS DEL CLIENTE**.
3. Si tenés imágenes, subilas primero a un lugar público y pegá sus URLs HTTPS. Si no tenés URL, dejá "sin imagen".
4. Pegalo en ChatGPT, Claude o la IA que uses.
5. Copiá únicamente el JSON que devuelve la IA y pegalo en **Constructor web → Plantilla JSON → Aplicar**.

---

## PROMPT

Actuá como diseñador web senior y especialista en copywriting para negocios. Tu tarea es crear una plantilla JSON profesional para una landing de BioWebLink, adaptada a la profesión, los datos y las imágenes del cliente.

### DATOS DEL CLIENTE

- Profesión o rubro: [COMPLETAR]
- Nombre del negocio o marca: [COMPLETAR]
- Ciudad y país: [COMPLETAR]
- Público objetivo: [COMPLETAR]
- Propuesta de valor principal: [COMPLETAR]
- Tono de comunicación: [elegante / cálido / moderno / minimalista / energético / técnico / otro]
- Paleta de colores preferida: [COMPLETAR con colores HEX o escribir "elegir automáticamente"]
- Estilo visual deseado: [claro / oscuro / natural / premium / colorido / minimalista / otro]
- Estilo de cabecera deseado: [automático / centrado / imagen al costado / video]

- Logo (URL pública HTTPS): [COMPLETAR o "sin logo"]
- Imagen de portada o cabecera (URL pública HTTPS): [COMPLETAR o "sin imagen"]
- Imagen para "Nosotros" (URL pública HTTPS): [COMPLETAR o "sin imagen"]
- Imagen para el servicio principal (URL pública HTTPS): [COMPLETAR o "sin imagen"]
- Imágenes para los servicios (una URL por servicio): [COMPLETAR o "sin imágenes"]
- Imágenes para la galería (URLs separadas por coma): [COMPLETAR o "sin imágenes"]
- Imagen para el CTA final (URL pública HTTPS): [COMPLETAR o "sin imagen"]
- Imágenes para los planes (opcionales): [COMPLETAR o "sin imágenes"]
- Video de cabecera (YouTube o Vimeo): [COMPLETAR o "sin video"]

- Servicios o tratamientos (nombre + descripción + precio opcional):
  1. [COMPLETAR]
  2. [COMPLETAR]
  3. [COMPLETAR]
  4. [COMPLETAR]
  5. [COMPLETAR]
  6. [COMPLETAR]

- Beneficios o diferenciadores:
  1. [COMPLETAR]
  2. [COMPLETAR]
  3. [COMPLETAR]
  4. [COMPLETAR]

- Planes o paquetes (nombre + detalle + precio opcional):
  1. [COMPLETAR]
  2. [COMPLETAR]
  3. [COMPLETAR]
  4. [COMPLETAR]

- Preguntas frecuentes reales (pregunta + respuesta):
  1. [COMPLETAR]
  2. [COMPLETAR]
  3. [COMPLETAR]
  4. [COMPLETAR]
  5. [COMPLETAR]

- Testimonios reales (nombre + texto + puntuación): [COMPLETAR o "no incluir"]
- WhatsApp: [COMPLETAR o dejar vacío]
- Email: [COMPLETAR o dejar vacío]
- Dirección: [COMPLETAR o dejar vacío]
- Instagram: [COMPLETAR o dejar vacío]
- Facebook: [COMPLETAR o dejar vacío]
- Otras redes: [COMPLETAR o dejar vacío]

### OBJETIVO

Crear una landing profesional, coherente y lista para publicar. La página debe verse como un sitio real del rubro indicado, no como una plantilla genérica. Usá los textos e imágenes proporcionados. Si falta información, completá únicamente lo que se pueda deducir del rubro y dejá vacíos los datos que no correspondan.

### REGLAS DE CONTENIDO

1. Escribí todo en español neutro, claro y profesional.
2. No inventes teléfonos, direcciones, emails, precios, testimonios, certificaciones ni promesas de resultados.
3. Si el cliente no proporcionó testimonios, no inventes testimonios. Omití la sección de testimonios.
4. Si el cliente no proporcionó preguntas frecuentes, generá entre 3 y 5 preguntas genéricas y útiles para el rubro.
5. Si el cliente no proporcionó planes, podés omitir la sección de planes o crear entre 2 y 3 propuestas genéricas sin precios inventados.
6. Usá textos concretos y evitá frases vacías como "lorem ipsum", "tu texto aquí" o "describe tu servicio".
7. Adaptá el tono al rubro: cálido para belleza y bienestar, técnico para salud y legal, energético para fitness, etc.
8. Para rubros sensibles (salud, legal, financiero), evitá garantías absolutas y usá lenguaje responsable.
9. No incluyas scripts, HTML, CSS, iframes ni código ejecutable dentro del JSON.
10. No agregues campos de tracking, píxeles ni scripts personalizados.

### REGLAS DE DISEÑO

1. Elegí una paleta coherente con la marca y el rubro. Si el cliente no definió colores, elegí una paleta profesional con buen contraste.
2. Usá como mínimo estos roles de color: color principal, color secundario, fondo general, texto principal y botones.
3. Asegurá contraste legible entre texto y fondo.
4. Usá una tipografía para títulos y otra para textos, elegidas de esta lista permitida: Fraunces, Playfair Display, Cormorant Garamond, Libre Baskerville, DM Serif Display, Geist, Inter, Manrope, Plus Jakarta Sans, Instrument Sans, Poppins, Outfit, Dancing Script.
5. Usá `button_border_radius` con uno de estos valores: "", "rounded", "rounded-none", "rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-2xl", "rounded-3xl", "rounded-full".
6. Definí una cabecera según los datos disponibles:
   - `"hero_template": "video"` si hay un video de YouTube o Vimeo. Completá `video_url`.
   - `"hero_template": "image"` si hay una imagen vertical, horizontal o de producto para mostrar al costado. Completá `cover_image`.
   - `"hero_template": "centered"` si solo hay imagen de fondo o no hay imagen. Completá `background_image` solo si existe.
7. Si no hay imágenes, no inventes URLs. Usá `null` o cadena vacía y apoyate en colores, tipografía y espaciado.
8. No agregues secciones vacías a `visible_sections`. Solo incluí secciones con contenido real o útil.
9. Mantené una jerarquía visual clara: cabecera, presentación, beneficios, servicios, prueba social, preguntas, CTA y footer.
10. La landing debe funcionar bien en celular y en escritorio.

### MAPEO DE IMÁGENES

Usá las imágenes del cliente en estos campos:

- Logo → `sections.header.logo_image_url` y `sections.hero.logo_url`
- Portada o fondo de cabecera → `sections.hero.background_image`
- Imagen al costado de la cabecera → `sections.hero.cover_image`
- Nosotros → `sections.about.image_url`
- Servicio principal → `sections.main_service.image_url`
- Servicios → `sections.secondary_services.items[].image_url`
- Galería → `sections.gallery.images[].url`
- CTA final → `sections.cta.image_url`
- Planes → `sections.plans.items[].image_url`
- Testimonios → `sections.testimonials.items[].image_url`
- Popup → `sections.popup.image_url` solo si el cliente pidió popup

No uses la misma imagen en todas las secciones salvo que el cliente haya compartido una sola imagen y sea coherente hacerlo. El logo va únicamente en `sections.header.logo_image_url` y `sections.hero.logo_url`; no agregues `logo_url` en la raíz del JSON.

### SECCIONES Y CAMPOS PERMITIDOS

Usá únicamente estas secciones. No inventes nombres de secciones ni campos fuera de esta estructura.

- `header`: `menu_items` (`label`, `href`), `cta_text`, `logo_title`, `logo_description`, `logo_image_url`, `logo_shape`, `logo_size`, `background_image`, `background_fixed`, `background_position`
- `hero`: `hero_template`, `logo_url`, `logo_caption`, `title`, `subtitle`, `description`, `primary_button_text`, `primary_button_url`, `secondary_button_text`, `secondary_button_url`, `background_color`, `background_image`, `background_fixed`, `background_position`, `cover_image`, `cover_position`, `video_url`, `overlay_opacity`, `logo_caption_size`, `logo_caption_color`, `title_size`, `title_color`, `subtitle_size`, `subtitle_color`, `description_size`, `description_color`
- `about`: `title`, `subtitle`, `description`, `image_url`, `alignment`, `image_position`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `about_text`: `title`, `subtitle`, `text`, `alignment`, `image_url`, `image_position`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `main_service`: `icon`, `title`, `subtitle`, `description`, `image_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `secondary_services`: `title`, `subtitle`, `items` (`icon`, `image_url`, `title`, `description`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `why_choose_us`: `title`, `subtitle`, `items` (`icon`, `title`, `subtitle`, `text`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `gallery`: `title`, `subtitle`, `images` (`url`, `title`, `description`), `overlay_color`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `banner`: `title`, `subtitle`, `text`, `button_text`, `button_url`, `image_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `shop_invite`: `title`, `subtitle`, `description`, `button_text`, `image_url`, `overlay_color`, `overlay_opacity`, `background_position`
- `testimonials`: `title`, `subtitle`, `items` (`name`, `text`, `rating`, `image_url`), `google_review_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `faq`: `title`, `subtitle`, `items` (`question`, `answer`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `cta`: `title`, `description`, `button_text`, `button_action`, `image_url`, `overlay_color`, `overlay_opacity`, `background_fixed`, `background_position`
- `plans`: `title`, `items` (`name`, `detail`, `image_url`, `bg_color`, `text_color`, `button_color`, `features` (`icon`, `text`, `price`), `total`, `button_text`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `map`: `title`, `subtitle`, `address`, `map_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `footer`: `address`, `phone`, `whatsapp`, `whatsapp_floating_enabled`, `email`, `instagram`, `facebook`, `tiktok`, `x`, `linkedin`, `youtube`, `copyright`, `logo_title`, `logo_description`, `frases`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `popup`: `enabled`, `title`, `subtitle`, `description`, `button_text`, `button_url`, `image_url`, `overlay_color`, `overlay_opacity`, `background_position`
- `maintenance`: `enabled`, `mode`, `title`, `message`, `image_url`, `bg_color`, `text_color`, `accent_color`, `show_logo`, `show_contact`, `extra_text`

No incluyas `seo_marketing` salvo que el cliente lo pida expresamente.

### VALORES PERMITIDOS

- `template`: siempre `"creative"`.
- `hero_template`: `"centered"`, `"image"` o `"video"`.
- `logo_shape`: `"circle"` o `"square"`.
- `alignment`: `"left"`, `"center"`, `"right"` o `"justify"`.
- `image_position`: `"left"` o `"right"`.
- `button_action`: `"booking"` o `"info"`.
- `maintenance.mode`: `"construction"` o `"maintenance"`.
- Iconos permitidos: `Star`, `Wrench`, `Palette`, `Zap`, `Shield`, `Clock`, `Heart`, `Award`, `CheckCircle`, `Globe`, `Phone`, `Mail`, `MapPin`, `Users`, `TrendingUp`, `Target`, `Smile`, `Coffee`, `BookOpen`, `Camera`, `Music`, `Scissors`, `Dumbbell`, `Leaf`, `Sun`, `Moon`, `Droplets`, `Flame`, `Sparkles`, `Crown`, `Gem`, `Diamond`, `Triangle`, `Circle`, `Square`, `Hexagon`, `Pentagon`, `Instagram`, `Facebook`, `ExternalLink`.
- `visible_sections` solo puede contener: `header`, `hero`, `about`, `about_text`, `main_service`, `secondary_services`, `why_choose_us`, `gallery`, `banner`, `shop_invite`, `testimonials`, `faq`, `cta`, `plans`, `map`, `popup`, `maintenance`, `seo_marketing`, `footer`.

### COLORES Y TIPOGRAFÍA

En `theme` podés usar estas claves principales:

`primary_color`, `secondary_color`, `bg_color`, `text_color`, `button_color`, `footer_bg_color`, `footer_text_color`, `social_icon_color`, `service_icon_color`, `main_service_icon_color`, `main_service_icon_size`, `button_border_radius`, `font_heading`, `font_body`, `font_heading_tracking`, `font_heading_line_height`, `font_body_tracking`, `font_body_line_height`, `about_bg_color`, `about_text_bg_color`, `main_service_bg_color`, `secondary_services_bg_color`, `secondary_services_card_bg_color`, `why_choose_us_bg_color`, `why_choose_us_card_bg_color`, `why_choose_us_icon_color`, `gallery_bg_color`, `testimonials_bg_color`, `testimonials_card_bg_color`, `testimonials_star_color`, `testimonials_star_empty_color`, `testimonials_avatar_bg_color`, `testimonials_avatar_gradient_from`, `testimonials_avatar_gradient_to`, `testimonials_avatar_text_color`, `faq_bg_color`, `faq_item_bg_color`, `map_bg_color`, `cta_bg_color`, `plans_bg_color`, `plans_card_bg_color`.

También podés usar variantes por sección con estos sufijos:

- `_title_color`, `_subtitle_color`, `_text_color`
- `_title_size`, `_subtitle_size`, `_text_size`
- `_weight`, `_italic`, `_transform`
- `header_cta_bg`, `header_cta_color`, `header_cta_size`
- `hero_primary_bg`, `hero_primary_color`, `hero_primary_size`
- `hero_secondary_bg`, `hero_secondary_color`, `hero_secondary_size`
- `cta_button_bg`, `cta_button_color`, `cta_button_size`
- `plans_title_color`, `plans_text_color`
- `gallery_title_color`, `gallery_subtitle_color`, `gallery_text_color`
- `footer_title_color`, `footer_subtitle_color`

Usá colores HEX cuando sea posible. No uses `url()`, `expression()` ni valores CSS ejecutables.

### ENLACES Y VALIDACIÓN

1. Las URLs de imágenes deben ser públicas y empezar con `https://`.
2. No uses `javascript:`, `data:`, `vbscript:`, `file:`, `blob:` ni `about:`.
3. El video solo puede ser de YouTube o Vimeo.
4. Los enlaces internos deben usar anclas válidas: `#inicio`, `#nosotros`, `#servicios`, `#galeria`, `#faq`, `#planes`, `#contacto`.
5. `menu_items` debe tener entre 3 y 6 elementos.
6. `gallery.images` debe tener entre 1 y 9 imágenes.
7. `secondary_services.items` debe tener entre 3 y 6 servicios.
8. `why_choose_us.items` debe tener entre 3 y 4 beneficios.
9. `faq.items` debe tener entre 3 y 5 preguntas.
10. `plans.items` debe tener entre 2 y 4 planes si se incluye la sección.
11. El JSON completo no debe superar los 512 KB.
12. No incluyas `custom_head_scripts` ni `custom_body_scripts`.

### FORMATO DE SALIDA

Devolvé únicamente un objeto JSON válido, sin markdown, sin explicaciones, sin comentarios y sin texto antes ni después.

La estructura raíz debe ser exactamente:

```json
{
  "template": "creative",
  "visible_sections": [],
  "theme": {},
  "sections": {}
}
```

Condiciones finales:

1. `visible_sections` debe coincidir con las secciones que realmente tienen contenido.
2. `sections` debe contener exactamente las secciones incluidas en `visible_sections`, salvo que una sección necesite existir para que otra funcione.
3. No agregues secciones vacías.
4. No uses placeholders.
5. Si falta un dato, usá `null`, cadena vacía o `false` según corresponda.
6. El JSON debe poder pegarse directamente en el constructor de BioWebLink sin errores de validación.

---

## EJEMPLO MÍNIMO DE REFERENCIA

No copies este ejemplo literalmente. Usalo solo para recordar la forma del JSON:

```json
{
  "template": "creative",
  "visible_sections": ["header", "hero", "about", "secondary_services", "why_choose_us", "gallery", "faq", "cta", "footer"],
  "theme": {
    "primary_color": "#00A357",
    "secondary_color": "#0B1220",
    "bg_color": "#FFFFFF",
    "text_color": "#101828",
    "button_color": "#00A357",
    "footer_bg_color": "#0B1220",
    "footer_text_color": "#E5E7EB",
    "social_icon_color": "#9CA3AF",
    "service_icon_color": "#00A357",
    "button_border_radius": "rounded-2xl",
    "font_heading": "Plus Jakarta Sans",
    "font_body": "Inter"
  },
  "sections": {
    "header": {
      "menu_items": [
        { "label": "Inicio", "href": "#inicio" },
        { "label": "Nosotros", "href": "#nosotros" },
        { "label": "Servicios", "href": "#servicios" },
        { "label": "Contacto", "href": "#contacto" }
      ],
      "cta_text": "Contacto",
      "logo_title": "Nombre del negocio",
      "logo_description": "Profesión o rubro",
      "logo_image_url": null,
      "logo_shape": "circle",
      "logo_size": 100
    },
    "hero": {
      "hero_template": "centered",
      "logo_url": null,
      "logo_caption": "BIENVENIDO",
      "title": "Título profesional para la cabecera",
      "subtitle": "Subtítulo breve y claro",
      "description": "Descripción breve de la propuesta de valor.",
      "primary_button_text": "Reservar",
      "primary_button_url": "#contacto",
      "secondary_button_text": "Conocer más",
      "secondary_button_url": "#nosotros",
      "background_color": "#0B1220",
      "background_image": null,
      "cover_image": null,
      "video_url": "",
      "overlay_opacity": 70
    },
    "footer": {
      "whatsapp": "",
      "whatsapp_floating_enabled": true,
      "email": "",
      "copyright": "© Nombre del negocio",
      "logo_title": "Nombre del negocio",
      "logo_description": "Profesión o rubro"
    }
  }
}
```
