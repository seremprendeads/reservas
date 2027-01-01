# Prompt para generar una plantilla JSON profesional

## Cómo usarlo

1. Copiá todo el texto de este archivo.
2. Completá los campos de la sección **DATOS DEL CLIENTE**, incluido el diseño de cabecera, las texturas y degradados, los separadores entre secciones y las secciones que querés.
3. Si tenés imágenes subidas a un lugar público, pegá sus URLs HTTPS. Si no las tenés, dejá "sin imagen": el JSON quedará con esos campos vacíos para que subas las imágenes después desde el constructor.
4. Si elegís cabecera con video y todavía no tenés el link, dejalo vacío: lo pegás después desde el constructor.
5. Pegalo en ChatGPT, Claude o la IA que uses.
6. Copiá únicamente el JSON que devuelve la IA y pegalo en **Constructor web → Crear Plantilla → Aplicar**.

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
- Diseño de cabecera (elegí UNA opción):
  - [ ] Centrado: texto centrado con fondo de color o imagen.
  - [ ] Imagen al costado: texto a la izquierda e imagen a la derecha.
  - [ ] Con video: video de YouTube o Vimeo como fondo.
  - [ ] Elegir automáticamente según los datos disponibles.

- Texturas de fondo y degradados por sección (elegí una opción de textura y sí/no para degradado en cada sección; si no marcás nada, no se usa):
  - Cabecera (header): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Portada principal (hero): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Nosotros / presentación (about): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Nosotros solo texto (about_text): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Servicio principal (main_service): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Servicios o tratamientos (secondary_services): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Por qué elegirnos / beneficios (why_choose_us): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Galería de imágenes (gallery): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Banner promocional (banner): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Invitación a la tienda (shop_invite): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Testimonios (testimonials): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Preguntas frecuentes (faq): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Llamada a la acción final (cta): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Planes o paquetes (plans): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Mapa o ubicación (map): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]
  - Popup promocional (popup): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [no disponible]
  - Pie de página (footer): textura [Ninguna / Cuadrícula / Puntos / Cuadrícula + puntos]; degradado [sí / no]

- Separadores entre secciones (elegí UNA forma para cada uno, o "sin separador"):
  - Hero → Nosotros (hero_about): [Onda suave / Onda doble / Curva / Inclinado / Zigzag / Sin separador]
  - CTA → Footer (cta_footer): [Onda suave / Onda doble / Curva / Inclinado / Zigzag / Sin separador]

- Imágenes (todas opcionales; si no tenés una URL, dejá "sin imagen" y la subís después desde el constructor):
  - Imagen de portada o fondo de cabecera (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Imagen al costado de la cabecera (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Imagen para "Nosotros" (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Imagen para el servicio principal (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Imágenes para los servicios (una URL por servicio): [COMPLETAR o "sin imágenes"]
  - Imágenes para la galería (URLs separadas por coma): [COMPLETAR o "sin imágenes"]
  - Imagen para el CTA final (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Fondo del banner promocional (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Fondo de la invitación a la tienda (URL pública HTTPS): [COMPLETAR o "sin imagen"]
  - Imágenes para los planes (opcionales): [COMPLETAR o "sin imágenes"]
  - Video de cabecera (YouTube o Vimeo): [COMPLETAR o dejar vacío para pegar el link después en el constructor]

- Fondos de Reservas y Bio (opcionales; se aplican aunque no se genere el bloque `demo`):
  - Fondo de Reservas (URL HTTPS pública): [COMPLETAR o "sin fondo"]
  - Fondo de Bio (URL HTTPS pública): [COMPLETAR o "sin fondo"]

- Plantilla demo completa (opcional; incluir el bloque `demo` SOLO si TODOS estos datos están completos):
  - Branding: fondo demo = usar el mismo "Fondo de Reservas" de arriba.
  - Bio: fondo demo = usar el mismo "Fondo de Bio" de arriba.
  - Productos demo (exactamente 3; cada uno con nombre, descripción, precio numérico, imagen principal y hasta 4 imágenes adicionales):
    1. Nombre: [COMPLETAR]; Descripción: [COMPLETAR]; Precio: [COMPLETAR]; Imagen principal: [COMPLETAR]; Imágenes adicionales: [COMPLETAR o "sin imágenes"]
    2. Nombre: [COMPLETAR]; Descripción: [COMPLETAR]; Precio: [COMPLETAR]; Imagen principal: [COMPLETAR]; Imágenes adicionales: [COMPLETAR o "sin imágenes"]
    3. Nombre: [COMPLETAR]; Descripción: [COMPLETAR]; Precio: [COMPLETAR]; Imagen principal: [COMPLETAR]; Imágenes adicionales: [COMPLETAR o "sin imágenes"]
  - Las URLs demo solo pueden ser HTTPS de `images.unsplash.com` o `images.pexels.com`.
  - Si falta cualquiera de los datos mínimos del demo (alguno de los fondos, 6 URLs en `Imágenes para la galería`, o los 3 productos con nombre, descripción, precio numérico e imagen principal), NO incluyas la propiedad `demo` en el JSON. Igual incluí en la raíz `branding_background_url` y/o `bio_background_url` con los fondos que estén completos.

- Secciones que querés en la landing (marcá sí o no):
  - Cabecera (header): sí (siempre)
  - Portada principal (hero): sí (siempre)
  - Nosotros / presentación (about): [sí / no]
  - Nosotros solo texto (about_text): [sí / no]
  - Servicio principal destacado (main_service): [sí / no]
  - Servicios o tratamientos (secondary_services): [sí / no]
  - Por qué elegirnos / beneficios (why_choose_us): [sí / no]
  - Galería de imágenes (gallery): [sí / no]
  - Banner promocional (banner): [sí / no]
  - Invitación a la tienda (shop_invite): [sí / no]
  - Testimonios (testimonials): [sí / no]
  - Preguntas frecuentes (faq): [sí / no]
  - Llamada a la acción final (cta): [sí / no]
  - Planes o paquetes (plans): [sí / no]
  - Mapa o ubicación (map): [sí / no]
  - Popup promocional (popup): [sí / no]
  - Página en mantenimiento o construcción (maintenance): [sí / no]
  - Pie de página (footer): sí (siempre)

- Si marcaste mapa (map): [COMPLETAR dirección exacta o link de Google Maps, o dejar vacío para cargarlo desde el constructor]

- Servicios o tratamientos (nombre + descripción):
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
- Link de Google Maps (opcional, se puede cargar después desde el constructor): [COMPLETAR o dejar vacío]
- Instagram: [COMPLETAR o dejar vacío]
- Facebook: [COMPLETAR o dejar vacío]
- Otras redes: [COMPLETAR o dejar vacío]

### OBJETIVO

Crear una landing profesional, coherente y lista para publicar. La página debe verse como un sitio real del rubro indicado, no como una plantilla genérica. Usá todo el texto, los datos y las imágenes proporcionados por el cliente, respetando el diseño de cabecera, las texturas y degradados que eligió en cada sección y las secciones que eligió. Si falta información, completá únicamente lo que se pueda deducir del rubro y dejá vacíos los datos, imágenes o links que el cliente cargará después desde el constructor.

### REGLAS DE CONTENIDO

1. Escribí todo en español neutro, claro y profesional.
2. No inventes teléfonos, direcciones, emails, precios, testimonios, certificaciones ni promesas de resultados.
3. Si el cliente no proporcionó testimonios, no inventes testimonios. Si marcó testimonios como "sí", dejá la sección con `items: []` para que los cargue desde el constructor; si marcó "no", omitila.
4. Si el cliente no proporcionó preguntas frecuentes y marcó la sección como "sí", generá entre 3 y 5 preguntas genéricas y útiles para el rubro.
5. Si el cliente no proporcionó planes y marcó la sección como "sí", creá entre 2 y 3 propuestas genéricas sin precios inventados (o dejá `items: []` para cargarlos desde el constructor); si marcó "no", omití la sección.
6. Usá textos concretos y evitá frases vacías como "lorem ipsum", "tu texto aquí" o "describe tu servicio".
7. Adaptá el tono al rubro: cálido para belleza y bienestar, técnico para salud y legal, energético para fitness, etc.
8. Para rubros sensibles (salud, legal, financiero), evitá garantías absolutas y usá lenguaje responsable.
9. No incluyas scripts, HTML, CSS, iframes ni código ejecutable dentro del JSON.
10. No agregues campos de tracking, píxeles ni scripts personalizados.
11. Respetá el diseño de cabecera elegido por el cliente y las secciones marcadas como "sí". No agregues secciones que marcó como "no".
12. El banner promocional es decorativo: no incluyas botón ni enlace (`button_text` y `button_url` no existen para `banner`).
13. No incluyas CSS personalizado para lograr las texturas: las texturas solo se aplican con las clases predefinidas permitidas en `custom_class`, según las reglas de diseño.

### REGLAS DE DISEÑO

1. Elegí una paleta coherente con la marca y el rubro. Si el cliente no definió colores, elegí una paleta profesional con buen contraste.
2. Usá como mínimo estos roles de color: color principal, color secundario, fondo general, texto principal y botones.
3. Asegurá contraste legible entre texto y fondo.
4. Usá una tipografía para títulos y otra para textos, elegidas de esta lista permitida: Fraunces, Playfair Display, Cormorant Garamond, Libre Baskerville, DM Serif Display, Geist, Inter, Manrope, Plus Jakarta Sans, Instrument Sans, Poppins, Outfit, Dancing Script.
5. Usá `button_border_radius` con uno de estos valores: "", "rounded", "rounded-none", "rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-2xl", "rounded-3xl", "rounded-full".
6. Respetá el diseño de cabecera que eligió el cliente:
   - `"hero_template": "centered"`: texto centrado con fondo de color o imagen. Completá `background_image` solo si el cliente dio una imagen.
   - `"hero_template": "image"`: texto a la izquierda e imagen al costado derecho. Completá `cover_image` solo si el cliente dio una imagen; si no, dejalo en `null` para que la suba desde el constructor.
   - `"hero_template": "video"`: video de YouTube o Vimeo como fondo. Si el cliente dio el link, completá `video_url`; si eligió video pero no dio link, dejá `video_url` como `""` para que lo pegue desde el constructor.
   - Si eligió "automático", aplicá el criterio anterior según los datos disponibles.
7. Separadores entre secciones: incluí siempre `sections.dividers` con `hero_about` y `cta_footer`. Si el cliente eligió una forma, usá `enabled: true`, `shape` con el id correspondiente, `height: 80` y `flip: false`. Si eligió "sin separador", usá `enabled: false`, `shape: "wave_soft"`, `height: 80` y `flip: false`. El color del separador se toma automáticamente del fondo de la sección de abajo; solo agregá `divider_hero_about_color` o `divider_cta_footer_color` en `theme` si el cliente pidió un color puntual.
8. Si no hay imágenes, no inventes URLs ni uses placeholders. Usá `null`, `""` o `[]` en los campos de imagen para que el cliente las cargue después desde el constructor, y apoyate en colores, tipografía y espaciado para que la landing se vea profesional incluso sin fotos.
9. Incluí en `visible_sections` únicamente las secciones que el cliente pidió (más header, hero y footer). Si pidió una sección pero todavía no tiene imágenes o datos (por ejemplo galería sin fotos o mapa sin dirección), incluila con esos campos vacíos para que los complete desde el constructor. No agregues secciones que marcó como "no".
10. Mantené una jerarquía visual clara: cabecera, presentación, beneficios, servicios, prueba social, preguntas, CTA y footer.
11. La landing debe funcionar bien en celular y en escritorio.
12. Texturas de fondo: aplicá exactamente la textura que el cliente eligió para cada sección en los DATOS DEL CLIENTE. No elijas otras secciones ni otras texturas. Usala solo mediante el campo `custom_class` de la sección, con uno de estos valores exactos: `"bg-cuadricula"` (cuadrícula), `"bg-puntos"` (puntos) o `"bg-cuadricula bg-puntos"` (ambas). En las secciones marcadas como "sin textura", dejá `custom_class` vacío o no lo incluyas. Las texturas traen un fondo oscuro propio (#111111 o #1a1a1a): respetá la elección del cliente y ajustá los colores de texto de esa sección si hace falta para mantener buen contraste; evitá aplicarlas sobre secciones con imagen de fondo salvo que el cliente lo haya pedido expresamente.
13. Degradados: activá degradados de fondo únicamente en las secciones donde el cliente eligió "degradado = sí" en los DATOS DEL CLIENTE. No actives degradados en las demás secciones ni elijas secciones extra. Usá solo las claves de degradado permitidas en `theme` o en `sections.hero`, elegí colores de la misma paleta y verificá que el texto mantenga contraste; si combinás una textura con un degradado en la misma sección, comprobá que el resultado no se vea recargado.
14. Tamaños y pesos de texto: completá en `theme` las variantes de tipografía de cada sección visible para que la landing no use valores genéricos. Los tamaños van como string en px sin unidad (por ejemplo `"18"`, `"22"`, `"28"`) y los pesos como string (`"400"` a `"800"`, `"normal"` o `"bold"`). Referencias que funcionan bien: títulos de sección y hero con peso `"700"`; `banner_subtitle_size: "28"`, `banner_text_size: "22"`, `banner_text_weight: "600"`; `faq_question_size: "22"`, `faq_question_weight: "500"`, `faq_text_size: "18"`; `shop_invite_title_weight: "700"`, `shop_invite_subtitle_weight: "700"`, `shop_invite_text_size: "18"`, `shop_invite_text_weight: "600"`. Adaptá los valores al rubro, pero no dejes los textos clave sin tamaño y peso explícitos.
15. Capas de fondo (overlay): siempre que una sección tenga imagen de fondo (`background_image`, o `image_url` en `banner`, `shop_invite`, `cta` y `popup`), definí la opacidad de la capa con un número de 0 a 100. Usá `overlay_opacity` en `hero` (sin color) y `overlay_opacity` + `overlay_color` en `banner`, `shop_invite`, `cta` y `popup`; en las demás secciones usá `background_overlay_opacity` + `background_overlay_color`. Referencias: hero 85, about_text 80, banner 80, shop_invite 60, cta 80. En fondos claros usá un overlay claro de la paleta (por ejemplo `#FCF8F6`) al 60–80; en fondos oscuros usá overlay oscuro al 60–85. No dejes el overlay por defecto cuando hay imagen de fondo; si la sección no tiene imagen de fondo, omití esas claves.
16. El banner promocional es solo texto e imagen decorativa: no lleva botón; verificá que título, subtítulo y descripción se lean bien sobre el overlay.

### MAPEO DE IMÁGENES

Usá las imágenes que el cliente compartió en estos campos (las que no compartió quedan vacías para cargarlas desde el constructor):

- Portada o fondo de cabecera → `sections.hero.background_image`
- Imagen al costado de la cabecera → `sections.hero.cover_image`
- Nosotros → `sections.about.image_url`
- Servicio principal → `sections.main_service.image_url`
- Servicios → `sections.secondary_services.items[].image_url`
- Galería → `sections.gallery.images[].url`
- CTA final → `sections.cta.image_url`
- Banner promocional → `sections.banner.image_url`
- Invitación a la tienda → `sections.shop_invite.image_url`
- Planes → `sections.plans.items[].image_url`
- Testimonios → `sections.testimonials.items[].image_url`
- Popup → `sections.popup.image_url` solo si el cliente pidió popup

No uses la misma imagen en todas las secciones salvo que el cliente haya compartido una sola imagen y sea coherente hacerlo. Dejá `sections.header.logo_image_url` y `sections.hero.logo_url` en `null`; no agregues `logo_url` en la raíz del JSON. Si el cliente no compartió una imagen, dejá ese campo en `null`, `""` o `[]` según corresponda; nunca inventes URLs.

### PLANTILLA DEMO (OPCIONAL)

Incluí una propiedad raíz `demo` solo si TODOS los datos demo están completos. Si falta cualquier dato mínimo, omití `demo` por completo (no generes el bloque con placeholders ni un bloque `demo` parcial).

- Campos raíz opcionales independientes del bloque `demo`:
  - `branding_background_url`: misma URL que `Fondo de Reservas` (o `null`).
  - `bio_background_url`: misma URL que `Fondo de Bio` (o `null`).
  - Incluilos siempre que el dato esté completo, aunque `demo` se omita. Aceptan cualquier URL HTTPS pública (sin usuario ni contraseña).
- `demo.landing`: `logo_url` (siempre `null`), `background_image_url` (misma URL de portada/fondo de cabecera, o `null` si no tiene) y `gallery` (exactamente las 6 URLs de `Imágenes para la galería`, únicas, como strings u objetos `{ "url", "title", "description" }`). Solo generá el bloque `demo` si `Imágenes para la galería` tiene exactamente 6 URLs y todas son HTTPS de `images.unsplash.com` o `images.pexels.com`; si no, omití `demo`. Usá las mismas 6 imágenes en `sections.gallery.images`; el sistema sincroniza la galería demo con esa sección.
- `demo.branding`: `background_image_url` (obligatoria) y `logo_url` (opcional; podés usar `null`).
- `demo.bio`: `bg_image_url` (obligatoria; también se acepta `background_image_url` como alias) y `avatar_url` (opcional; podés usar `null`).
- `demo.products`: exactamente 3 objetos con `demo_key` `"demo-1"`, `"demo-2"` y `"demo-3"` (sin repetir), `name`, `description`, `price` (número, no string), `image` (imagen principal) e `images` (0 a 4 imágenes adicionales).
- Allowlist demo: solo URLs `https://images.unsplash.com/...` o `https://images.pexels.com/...`, sin puertos, usuarios, contraseña ni backslashes. No uses Pixabay, `plus.unsplash.com` ni `data:`, `blob:` o rutas internas.
- No repitas URLs dentro de la galería demo ni dentro de las imágenes de un mismo producto (la principal no puede repetirse en `images`).
- Los 3 productos demo deben tener nombre, descripción, precio numérico e imagen principal. Si el cliente no dio alguno de esos datos, no generes el bloque `demo` (no inventes precios).

Forma de referencia:

```json
{
  "demo": {
    "landing": {
      "logo_url": null,
      "background_image_url": "https://images.unsplash.com/...",
      "gallery": [
        { "url": "https://images.unsplash.com/...", "title": "Ambiente", "description": "Descripción breve" }
      ]
    },
    "branding": {
      "logo_url": null,
      "background_image_url": "https://images.unsplash.com/..."
    },
    "bio": {
      "avatar_url": null,
      "bg_image_url": "https://images.unsplash.com/..."
    },
    "products": [
      {
        "demo_key": "demo-1",
        "name": "Producto demo 1",
        "description": "Descripción del producto",
        "price": 15000,
        "image": "https://images.unsplash.com/...",
        "images": []
      }
    ]
  }
}
```

El ejemplo es solo de forma: `demo.landing.gallery` debe tener exactamente 6 imágenes y `demo.products` exactamente `demo-1`, `demo-2` y `demo-3`.

### SECCIONES Y CAMPOS PERMITIDOS

Usá únicamente estas secciones. No inventes nombres de secciones ni campos fuera de esta estructura.

Todas las secciones de la landing (excepto `maintenance` y `dividers`) aceptan además `custom_class`, pero solo podés usar las clases de textura permitidas: `"bg-cuadricula"`, `"bg-puntos"` o `"bg-cuadricula bg-puntos"` (o dejarlo vacío). No uses `custom_class` para ninguna otra clase.

- `header`: `menu_items` (`label`, `href`), `cta_text`, `logo_title`, `logo_description`, `logo_image_url`, `logo_shape`, `logo_size`, `background_image`, `background_fixed`, `background_position`
- `hero`: `hero_template`, `logo_url`, `logo_caption`, `title`, `subtitle`, `description`, `primary_button_text`, `primary_button_url`, `secondary_button_text`, `secondary_button_url`, `background_color`, `background_gradient_enabled`, `background_gradient_from_color`, `background_gradient_mid_color`, `background_gradient_to_color`, `background_gradient_angle`, `background_image`, `background_fixed`, `background_position`, `cover_image`, `cover_position`, `video_url`, `overlay_opacity`, `logo_caption_size`, `logo_caption_color`, `title_size`, `title_color`, `subtitle_size`, `subtitle_color`, `description_size`, `description_color`
- `about`: `title`, `subtitle`, `description`, `image_url`, `alignment`, `image_position`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `about_text`: `title`, `subtitle`, `text`, `alignment`, `image_url`, `image_position`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `main_service`: `icon`, `title`, `subtitle`, `description`, `image_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `secondary_services`: `title`, `subtitle`, `items` (`icon`, `image_url`, `title`, `description`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `why_choose_us`: `title`, `subtitle`, `items` (`icon`, `title`, `subtitle`, `text`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `gallery`: `title`, `subtitle`, `images` (`url`, `title`, `description`), `overlay_color`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `banner`: `title`, `subtitle`, `description`, `image_url`, `overlay_color`, `overlay_opacity`, `background_fixed`, `background_position` (banner decorativo, sin botón ni enlace)
- `shop_invite`: `title`, `subtitle`, `description`, `button_text`, `image_url`, `overlay_color`, `overlay_opacity`, `background_position`
- `testimonials`: `title`, `subtitle`, `items` (`name`, `text`, `rating`, `image_url`), `google_review_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `faq`: `title`, `subtitle`, `items` (`question`, `answer`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `cta`: `title`, `description`, `button_text`, `button_action`, `image_url`, `overlay_color`, `overlay_opacity`, `background_fixed`, `background_position`
- `plans`: `title`, `items` (`name`, `detail`, `image_url`, `bg_color`, `text_color`, `button_color`, `features` (`icon`, `text`, `price`), `total`, `button_text`), `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `map`: `title`, `subtitle`, `address`, `map_url`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `footer`: `address`, `phone`, `whatsapp`, `whatsapp_floating_enabled`, `email`, `instagram`, `facebook`, `tiktok`, `x`, `linkedin`, `youtube`, `copyright`, `logo_title`, `logo_description`, `frases`, `background_image`, `background_fixed`, `background_position`, `background_overlay_color`, `background_overlay_opacity`
- `popup`: `enabled`, `title`, `subtitle`, `description`, `button_text`, `button_url`, `image_url`, `overlay_color`, `overlay_opacity`, `background_position`
- `maintenance`: `enabled`, `mode`, `title`, `message`, `image_url`, `bg_color`, `text_color`, `accent_color`, `show_logo`, `show_contact`, `extra_text`
- `dividers` (siempre presente en `sections`, no va en `visible_sections`): `hero_about` (`enabled`, `shape`, `height`, `flip`), `cta_footer` (`enabled`, `shape`, `height`, `flip`)

No incluyas `seo_marketing` salvo que el cliente lo pida expresamente.

### VALORES PERMITIDOS

- `template`: siempre `"creative"`.
- `hero_template`: `"centered"`, `"image"` o `"video"`.
- `logo_shape`: `"circle"` o `"square"`.
- `alignment`: `"left"`, `"center"`, `"right"` o `"justify"`.
- `image_position`: `"left"` o `"right"`.
- `button_action`: `"booking"` o `"info"`.
- `maintenance.mode`: `"construction"` o `"maintenance"`.
- `dividers.*.shape`: `"wave_soft"` (Onda suave), `"wave_double"` (Onda doble), `"curve"` (Curva), `"slant"` (Inclinado) o `"zigzag"` (Zigzag).
- `dividers.*.height`: entero entre `40` y `160`; usá `80` salvo que el cliente pida otra altura.
- `dividers.*.enabled` y `dividers.*.flip`: `true` o `false`.
- Iconos permitidos: `Star`, `Wrench`, `Palette`, `Zap`, `Shield`, `Clock`, `Heart`, `Award`, `CheckCircle`, `Globe`, `Phone`, `Mail`, `MapPin`, `Users`, `TrendingUp`, `Target`, `Smile`, `Coffee`, `BookOpen`, `Camera`, `Music`, `Scissors`, `Dumbbell`, `Leaf`, `Sun`, `Moon`, `Droplets`, `Flame`, `Sparkles`, `Crown`, `Gem`, `Diamond`, `Triangle`, `Circle`, `Square`, `Hexagon`, `Pentagon`, `Instagram`, `Facebook`, `ExternalLink`.
- `visible_sections` solo puede contener: `header`, `hero`, `about`, `about_text`, `main_service`, `secondary_services`, `why_choose_us`, `gallery`, `banner`, `shop_invite`, `testimonials`, `faq`, `cta`, `plans`, `map`, `popup`, `maintenance`, `seo_marketing`, `footer`.
- `custom_class`: `""`, `"bg-cuadricula"`, `"bg-puntos"` o `"bg-cuadricula bg-puntos"` (solo en las secciones indicadas arriba; no en `maintenance` ni en `dividers`).

### COLORES Y TIPOGRAFÍA

En `theme` podés usar estas claves principales:

`primary_color`, `secondary_color`, `bg_color`, `text_color`, `button_color`, `footer_bg_color`, `footer_text_color`, `social_icon_color`, `service_icon_color`, `main_service_icon_color`, `main_service_icon_size`, `button_border_radius`, `font_heading`, `font_body`, `font_heading_tracking`, `font_heading_line_height`, `font_body_tracking`, `font_body_line_height`, `about_bg_color`, `about_text_bg_color`, `main_service_bg_color`, `secondary_services_bg_color`, `secondary_services_card_bg_color`, `why_choose_us_bg_color`, `why_choose_us_card_bg_color`, `why_choose_us_icon_color`, `gallery_bg_color`, `testimonials_bg_color`, `testimonials_card_bg_color`, `testimonials_star_color`, `testimonials_star_empty_color`, `testimonials_avatar_bg_color`, `testimonials_avatar_gradient_from`, `testimonials_avatar_gradient_to`, `testimonials_avatar_text_color`, `faq_bg_color`, `faq_item_bg_color`, `map_bg_color`, `cta_bg_color`, `plans_bg_color`, `plans_card_bg_color`, `divider_hero_about_color`, `divider_cta_footer_color`.

También podés usar variantes por sección con estos sufijos:

- `_title_color`, `_subtitle_color`, `_text_color`
- `_title_size`, `_subtitle_size`, `_text_size`
- `_weight`, `_italic`, `_transform`
- `header_cta_bg`, `header_cta_color`, `header_cta_size`
- `hero_primary_bg`, `hero_primary_color`, `hero_primary_size`
- `hero_secondary_bg`, `hero_secondary_color`, `hero_secondary_size`
- `cta_button_bg`, `cta_button_color`, `cta_button_size`
- `shop_invite_button_bg`, `shop_invite_button_color`, `shop_invite_button_size`
- `plans_title_color`, `plans_text_color`
- `gallery_title_color`, `gallery_subtitle_color`, `gallery_text_color`
- `footer_title_color`, `footer_subtitle_color`

Las claves de tamaño, peso y color siguen el patrón `<seccion>_<elemento>_size`, `<seccion>_<elemento>_weight` y `<seccion>_<elemento>_color` (por ejemplo `hero_title_weight`, `banner_subtitle_size`, `banner_text_size`, `banner_text_weight`, `faq_question_size`, `faq_question_weight`, `faq_text_size`, `shop_invite_title_weight`, `shop_invite_subtitle_weight`, `shop_invite_text_size`, `shop_invite_text_weight`). Los valores de `_size` son strings numéricos en px sin unidad (por ejemplo `"18"`, `"22"`, `"28"`) y los `_weight` admiten `"100"` a `"900"`, `"normal"` o `"bold"`.

Degradados de fondo en `theme`: activalos con `<base>_gradient_enabled: "1"` y definí `<base>_gradient_from` y `<base>_gradient_to` (HEX), con `<base>_gradient_mid` opcional (HEX) y `<base>_gradient_angle` (grados como string, de `"0"` a `"360"`). Las bases permitidas son: `header_bg`, `about_bg`, `about_text_bg`, `main_service_bg`, `secondary_services_bg`, `why_choose_us_bg`, `gallery_bg`, `banner_bg`, `shop_invite_bg`, `testimonials_bg`, `faq_bg`, `cta_bg`, `plans_bg`, `map_bg` y `footer_bg`.

Degradados permitidos en `sections.hero`:
- Fondo: `background_gradient_enabled` (`true`/`false`), `background_gradient_from_color`, `background_gradient_mid_color` y `background_gradient_to_color` (HEX), y `background_gradient_angle` (número de 0 a 360).
- Título (opcional): en `theme`, `hero_title_gradient_enabled: "1"`, `hero_title_gradient_from`, `hero_title_gradient_mid` y `hero_title_gradient_to` (HEX), y `hero_title_gradient_angle` (grados como string). Usalo solo si el título mantiene buen contraste.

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

La estructura raíz debe ser exactamente esta (más las propiedades opcionales `branding_background_url`, `bio_background_url` y `demo`):

```json
{
  "template": "creative",
  "visible_sections": [],
  "theme": {},
  "sections": {},
  "branding_background_url": null,
  "bio_background_url": null
}
```

Si el cliente completó `Fondo de Reservas` o `Fondo de Bio`, incluí `branding_background_url` y/o `bio_background_url` en la raíz aunque no generes `demo`. Si y solo si todos los datos demo están completos, agregá también `demo` con `landing`, `branding`, `bio` y `products`.

Condiciones finales:

1. `visible_sections` debe incluir solo las secciones que el cliente pidió (header, hero y footer siempre presentes).
2. `sections` debe contener exactamente las secciones incluidas en `visible_sections`, salvo `dividers` (que siempre va en `sections` y nunca en `visible_sections`) o que una sección necesite existir para que otra funcione.
3. No agregues secciones que el cliente marcó como "no". Si pidió una sección pero faltan imágenes o datos, incluila con esos campos vacíos (`null`, `""` o `[]`) para completarla desde el constructor.
4. No uses placeholders como "tu texto aquí" ni URLs de ejemplo.
5. Si falta un dato, usá `null`, cadena vacía o `false` según corresponda.
6. El JSON debe poder pegarse directamente en el constructor de BioWebLink sin errores de validación.
7. `demo` es opcional: includilo solo si TODOS los datos demo están completos; si falta algo, omitilo por completo sin placeholders.
8. Todas las URLs de `demo` deben ser HTTPS de `images.unsplash.com` o `images.pexels.com`; no uses otras fuentes.
9. `demo.landing.gallery` debe tener exactamente 6 imágenes únicas tomadas de `Imágenes para la galería`, y `demo.products` exactamente 3 productos con `demo_key` `demo-1`, `demo-2` y `demo-3`; si usás `sections.gallery`, sus 6 imágenes deben coincidir con la galería demo.
10. Si el cliente completó `Fondo de Reservas` o `Fondo de Bio`, incluí siempre `branding_background_url` y/o `bio_background_url` en la raíz aunque no generes `demo`.
11. Aplicá las texturas y los degradados exactamente en las secciones que el cliente eligió; no agregues `bg-cuadricula`/`bg-puntos` ni actives claves de degradado en las secciones marcadas como "sin textura" o "degradado = no".

---

## EJEMPLO MÍNIMO DE REFERENCIA

No copies este ejemplo literalmente. Usalo solo para recordar la forma del JSON (no incluye texturas ni degradados para mantenerlo mínimo; agregalos solo en las secciones elegidas por el cliente):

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
    "dividers": {
      "hero_about": { "enabled": true, "shape": "wave_soft", "height": 80, "flip": false },
      "cta_footer": { "enabled": false, "shape": "wave_soft", "height": 80, "flip": false }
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
