import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent } from '../../../../components/ui/card';
import { ColorField } from '../../../../components/ui/color-field';
import { Input } from '../../../../components/ui/input';
import { authInvoke } from '../../../../pages/admin/helpers';
import { DIVIDER_SHAPES, DIVIDER_VIEWBOX, type DividerShapeId } from '../../lib/dividers';
import {
  DEFAULT_PATTERN_DOTS_BG_COLOR,
  DEFAULT_PATTERN_DOTS_COLOR,
  DEFAULT_PATTERN_GRID_BG_COLOR,
  DEFAULT_PATTERN_GRID_COLOR,
} from '../../lib/patterns';

type HeaderDesign = 'centered' | 'image' | 'video' | 'auto';
type DividerChoice = DividerShapeId | '';
type PatternChoice = '' | 'bg-cuadricula' | 'bg-puntos' | 'bg-cuadricula bg-puntos';
type DecorSectionKey =
  | 'header'
  | 'hero'
  | 'about'
  | 'about_text'
  | 'main_service'
  | 'secondary_services'
  | 'why_choose_us'
  | 'gallery'
  | 'banner'
  | 'plans'
  | 'testimonials'
  | 'shop_invite'
  | 'faq'
  | 'map'
  | 'cta'
  | 'footer';

interface SectionDecorState {
  pattern: PatternChoice;
  gradient: boolean;
}

type DecorState = Record<DecorSectionKey, SectionDecorState>;

interface ServiceItem {
  name: string;
  description: string;
}

interface PlanItem {
  name: string;
  detail: string;
  price: string;
}

interface FaqItem {
  question: string;
  answer: string;
}

interface DemoProductItem {
  name: string;
  description: string;
  price: string;
  image: string;
  images: string[];
}

interface DemoFormState {
  brandingLogo: string;
  brandingBackground: string;
  bioAvatar: string;
  bioBackground: string;
  products: DemoProductItem[];
}

interface FormState {
  profession: string;
  businessName: string;
  location: string;
  audience: string;
  keywords: string;
  valueProposition: string;
  tone: string;
  palette: string;
  visualStyle: string;
  patternGridColor: string;
  patternDotsColor: string;
  patternGridBgColor: string;
  patternDotsBgColor: string;
  headerDesign: HeaderDesign;
  decor: DecorState;
  dividers: {
    heroAbout: DividerChoice;
    ctaFooter: DividerChoice;
  };
  images: {
    logo: string;
    heroBackground: string;
    heroCover: string;
    about: string;
    aboutTextBackground: string;
    mainService: string;
    services: string;
    gallery: string;
    cta: string;
    bannerBackground: string;
    shopInviteBackground: string;
    plans: string;
    video: string;
  };
  sections: {
    about: boolean;
    about_text: boolean;
    main_service: boolean;
    secondary_services: boolean;
    why_choose_us: boolean;
    gallery: boolean;
    banner: boolean;
    shop_invite: boolean;
    testimonials: boolean;
    faq: boolean;
    cta: boolean;
    plans: boolean;
    map: boolean;
    maintenance: boolean;
  };
  mapInfo: string;
  services: ServiceItem[];
  benefits: string;
  plans: PlanItem[];
  faqs: FaqItem[];
  testimonials: string;
  whatsapp: string;
  email: string;
  address: string;
  mapsUrl: string;
  instagram: string;
  facebook: string;
  otherSocials: string;
  demo: DemoFormState;
}

interface ClientFormPageProps {
  businessId?: string;
  businessName?: string;
  slug?: string;
}

const HEADER_OPTIONS: { value: HeaderDesign; title: string; description: string }[] = [
  { value: 'centered', title: 'Centrado', description: 'Texto centrado con fondo de color o imagen.' },
  { value: 'image', title: 'Imagen al costado', description: 'Texto a la izquierda e imagen a la derecha.' },
  { value: 'video', title: 'Con video', description: 'Video de YouTube o Vimeo como fondo.' },
  { value: 'auto', title: 'Automático', description: 'Que la IA elija según los datos disponibles.' },
];

const DIVIDER_OPTIONS: { id: DividerChoice; label: string; path?: string }[] = [
  { id: '', label: 'Sin separador' },
  ...DIVIDER_SHAPES.map(shape => ({ id: shape.id, label: shape.label, path: shape.path })),
];

const DIVIDER_POSITIONS: { key: keyof FormState['dividers']; title: string; description: string }[] = [
  { key: 'heroAbout', title: 'Hero → Nosotros', description: 'Se dibuja al final de la portada, antes de Nosotros.' },
  { key: 'ctaFooter', title: 'CTA → Pie de Página', description: 'Se dibuja al final de la llamada a la acción, antes del pie de página.' },
];

function dividerLabel(choice: DividerChoice): string {
  if (!choice) return 'Sin separador';
  const label = DIVIDER_SHAPES.find(shape => shape.id === choice)?.label || choice;
  return `${label} (${choice})`;
}

const SECTION_OPTIONS: { key: keyof FormState['sections']; label: string; hint?: string }[] = [
  { key: 'about', label: 'Nosotros / presentación' },
  { key: 'about_text', label: 'Nosotros solo texto' },
  { key: 'main_service', label: 'Servicio principal destacado' },
  { key: 'secondary_services', label: 'Servicios o tratamientos' },
  { key: 'why_choose_us', label: 'Por qué elegirnos / beneficios' },
  { key: 'gallery', label: 'Galería de imágenes' },
  { key: 'banner', label: 'Banner promocional' },
  { key: 'plans', label: 'Planes o paquetes' },
  { key: 'testimonials', label: 'Testimonios' },
  { key: 'shop_invite', label: 'Invitación a la tienda' },
  { key: 'faq', label: 'Preguntas frecuentes' },
  { key: 'map', label: 'Mapa o ubicación' },
  { key: 'cta', label: 'Llamada a la acción final' },
  { key: 'maintenance', label: 'Página en mantenimiento o construcción' },
];

const PATTERN_OPTIONS: { value: PatternChoice; label: string }[] = [
  { value: '', label: 'Sin textura' },
  { value: 'bg-cuadricula', label: 'Cuadrícula' },
  { value: 'bg-puntos', label: 'Puntos' },
  { value: 'bg-cuadricula bg-puntos', label: 'Cuadrícula + puntos' },
];

const DECOR_SECTION_OPTIONS: { key: DecorSectionKey; label: string; gradient: boolean }[] = [
  { key: 'header', label: 'Cabecera', gradient: true },
  { key: 'hero', label: 'Portada principal', gradient: true },
  { key: 'about', label: 'Nosotros / presentación', gradient: true },
  { key: 'about_text', label: 'Nosotros solo texto', gradient: true },
  { key: 'main_service', label: 'Servicio principal', gradient: true },
  { key: 'secondary_services', label: 'Servicios o tratamientos', gradient: true },
  { key: 'why_choose_us', label: 'Por qué elegirnos / beneficios', gradient: true },
  { key: 'gallery', label: 'Galería de imágenes', gradient: true },
  { key: 'banner', label: 'Banner promocional', gradient: true },
  { key: 'plans', label: 'Planes o paquetes', gradient: true },
  { key: 'testimonials', label: 'Testimonios', gradient: true },
  { key: 'shop_invite', label: 'Invitación a la tienda', gradient: true },
  { key: 'faq', label: 'Preguntas frecuentes', gradient: true },
  { key: 'map', label: 'Mapa o ubicación', gradient: true },
  { key: 'cta', label: 'Llamada a la acción final', gradient: true },
  { key: 'footer', label: 'Pie de página', gradient: true },
];

function createDefaultDecor(): DecorState {
  return Object.fromEntries(
    DECOR_SECTION_OPTIONS.map(option => [option.key, { pattern: '', gradient: false }]),
  ) as DecorState;
}

function normalizePatternChoice(value: unknown): PatternChoice {
  return value === 'bg-cuadricula' || value === 'bg-puntos' || value === 'bg-cuadricula bg-puntos'
    ? value
    : '';
}

function mergeDecor(
  saved: Partial<Record<DecorSectionKey, Partial<SectionDecorState>>> | undefined,
  fallback: DecorState,
): DecorState {
  const result = { ...fallback };
  for (const option of DECOR_SECTION_OPTIONS) {
    const savedItem = saved?.[option.key];
    result[option.key] = {
      pattern: normalizePatternChoice(savedItem?.pattern),
      gradient: option.gradient && savedItem?.gradient === true,
    };
  }
  return result;
}

function createDefaultDemoProduct(): DemoProductItem {
  return {
    name: '',
    description: '',
    price: '',
    image: '',
    images: ['', '', '', ''],
  };
}

function createDefaultDemo(): DemoFormState {
  return {
    brandingLogo: '',
    brandingBackground: '',
    bioAvatar: '',
    bioBackground: '',
    products: [createDefaultDemoProduct(), createDefaultDemoProduct(), createDefaultDemoProduct()],
  };
}

function mergeDemoProduct(saved: Partial<DemoProductItem> | undefined, fallback: DemoProductItem): DemoProductItem {
  const savedImages = Array.isArray(saved?.images) ? saved.images : [];
  return {
    name: typeof saved?.name === 'string' ? saved.name : fallback.name,
    description: typeof saved?.description === 'string' ? saved.description : fallback.description,
    price: typeof saved?.price === 'string' ? saved.price : fallback.price,
    image: typeof saved?.image === 'string' ? saved.image : fallback.image,
    images: Array.from({ length: 4 }, (_, index) => {
      const value = savedImages[index];
      return typeof value === 'string' ? value : '';
    }),
  };
}

function mergeDemo(saved: Partial<DemoFormState> | undefined, fallback: DemoFormState): DemoFormState {
  const savedProducts = Array.isArray(saved?.products) ? saved.products : [];
  return {
    brandingLogo: typeof saved?.brandingLogo === 'string' ? saved.brandingLogo : fallback.brandingLogo,
    brandingBackground: typeof saved?.brandingBackground === 'string' ? saved.brandingBackground : fallback.brandingBackground,
    bioAvatar: typeof saved?.bioAvatar === 'string' ? saved.bioAvatar : fallback.bioAvatar,
    bioBackground: typeof saved?.bioBackground === 'string' ? saved.bioBackground : fallback.bioBackground,
    products: fallback.products.map((product, index) => mergeDemoProduct(savedProducts[index], product)),
  };
}

function createDefaultForm(businessName?: string): FormState {
  return {
    profession: '',
    businessName: businessName || '',
    location: '',
    audience: '',
    keywords: '',
    valueProposition: '',
    tone: '',
    palette: '',
    visualStyle: '',
    patternGridColor: '',
    patternDotsColor: '',
    patternGridBgColor: '',
    patternDotsBgColor: '',
    headerDesign: 'auto',
    decor: createDefaultDecor(),
    dividers: {
      heroAbout: '',
      ctaFooter: '',
    },
    images: {
      logo: '',
      heroBackground: '',
      heroCover: '',
      about: '',
      aboutTextBackground: '',
      mainService: '',
      services: '',
      gallery: '',
      cta: '',
      bannerBackground: '',
      shopInviteBackground: '',
      plans: '',
      video: '',
    },
    sections: {
      about: true,
      about_text: false,
      main_service: false,
      secondary_services: true,
      why_choose_us: true,
      gallery: false,
      banner: false,
      shop_invite: false,
      testimonials: false,
      faq: true,
      cta: true,
      plans: false,
      map: false,
      maintenance: false,
    },
    mapInfo: '',
    services: [],
    benefits: '',
    plans: [],
    faqs: [],
    testimonials: '',
    whatsapp: '',
    email: '',
    address: '',
    mapsUrl: '',
    instagram: '',
    facebook: '',
    otherSocials: '',
    demo: createDefaultDemo(),
  };
}

function mergeWithDefaults(saved: Partial<FormState>, fallback: FormState): FormState {
  return {
    ...fallback,
    ...saved,
    decor: mergeDecor(saved.decor, fallback.decor),
    dividers: { ...fallback.dividers, ...(saved.dividers || {}) },
    images: { ...fallback.images, ...(saved.images || {}) },
    sections: { ...fallback.sections, ...(saved.sections || {}) },
    services: Array.isArray(saved.services) ? saved.services : fallback.services,
    plans: Array.isArray(saved.plans) ? saved.plans : fallback.plans,
    faqs: Array.isArray(saved.faqs) ? saved.faqs : fallback.faqs,
    demo: mergeDemo(saved.demo, fallback.demo),
  };
}

function listSlots(value: string, count: number): string[] {
  const lines = value.split(/\r?\n/);
  return Array.from({ length: count }, (_, index) => lines[index] || '');
}

function splitList(value: string): string {
  return value
    .split(/[\n,]+/)
    .map(item => item.trim())
    .filter(Boolean)
    .join(', ');
}

function buildFormText(form: FormState): string {
  const value = (text: string, fallback = '') => text.trim() || fallback;
  const image = (url: string) => url.trim() || 'sin imagen';
  const lines: string[] = [];

  lines.push('# DATOS DEL CLIENTE');
  lines.push('');
  lines.push('Compartí este formulario junto con el prompt de BioWebLink para generar la plantilla JSON.');
  lines.push('');
  lines.push(`- Profesión o rubro: ${value(form.profession)}`);
  lines.push(`- Nombre del negocio o marca: ${value(form.businessName)}`);
  lines.push(`- Ciudad y país: ${value(form.location)}`);
  lines.push(`- Público objetivo: ${value(form.audience)}`);
  lines.push(`- Palabras clave para buscadores (sections.seo_marketing.general.keywords): ${value(form.keywords, 'elegir automáticamente')}`);
  lines.push(`- Propuesta de valor principal: ${value(form.valueProposition)}`);
  lines.push(`- Tono de comunicación: ${value(form.tone, 'elegir automáticamente')}`);
  lines.push(`- Paleta de colores preferida: ${value(form.palette, 'elegir automáticamente')}`);
  lines.push(`- Estilo visual deseado: ${value(form.visualStyle, 'elegir automáticamente')}`);
  const headerLabel = HEADER_OPTIONS.find(option => option.value === form.headerDesign)?.title || 'Automático';
  lines.push(`- Diseño de cabecera: ${headerLabel}`);
  lines.push(`- Color de líneas de cuadrícula (sections.advanced.pattern_grid_color): ${value(form.patternGridColor, 'elegir automáticamente')}`);
  lines.push(`- Color de puntos (sections.advanced.pattern_dots_color): ${value(form.patternDotsColor, 'elegir automáticamente')}`);
  lines.push(`- Fondo de cuadrícula (sections.advanced.pattern_grid_bg_color): ${value(form.patternGridBgColor, 'elegir automáticamente')}`);
  lines.push(`- Fondo de puntos (sections.advanced.pattern_dots_bg_color): ${value(form.patternDotsBgColor, 'elegir automáticamente')}`);
  lines.push('- Texturas de fondo (cuadrícula y/o puntos) y degradados, sección por sección (el cliente ya eligió; respetar exactamente y no agregar en otras secciones):');
  for (const option of DECOR_SECTION_OPTIONS) {
    const decor = form.decor[option.key];
    const patternLabel = PATTERN_OPTIONS.find(item => item.value === decor.pattern)?.label.toLowerCase() || 'ninguna';
    const gradientLabel = decor.gradient ? 'sí' : 'no';
    lines.push(`  - ${option.label}: textura = ${patternLabel}; degradado = ${gradientLabel}`);
  }
  lines.push('- Separadores entre secciones (sections.dividers):');
  lines.push(`  - Hero → Nosotros (hero_about): ${dividerLabel(form.dividers.heroAbout)}`);
  lines.push(`  - CTA → Pie de Página (cta_footer): ${dividerLabel(form.dividers.ctaFooter)}`);
  lines.push('');
  lines.push('- Imágenes (todas opcionales; si están vacías se cargan después desde el constructor):');
  lines.push(`  - Fondo de cabecera: ${image(form.images.heroBackground)}`);
  lines.push(`  - Imagen al costado de la cabecera: ${image(form.images.heroCover)}`);
  lines.push(`  - Imagen para "Nosotros": ${image(form.images.about)}`);
  lines.push(`  - Fondo de "Nosotros solo texto" (about_text.background_image): ${image(form.images.aboutTextBackground)}`);
  lines.push(`  - Imagen para el servicio principal: ${image(form.images.mainService)}`);
  lines.push(`  - Imágenes para los servicios: ${splitList(form.images.services) || 'sin imágenes'}`);
  lines.push(`  - Imágenes para la galería: ${splitList(form.images.gallery) || 'sin imágenes'}`);
  lines.push(`  - Imagen para el CTA final: ${image(form.images.cta)}`);
  lines.push(`  - Fondo del banner promocional: ${image(form.images.bannerBackground)}`);
  lines.push(`  - Fondo de la invitación a la tienda: ${image(form.images.shopInviteBackground)}`);
  lines.push(`  - Imágenes para los planes: ${splitList(form.images.plans) || 'sin imágenes'}`);
  lines.push(`  - Video de cabecera: ${value(form.images.video, 'sin video')}`);
  lines.push('');
  lines.push('- Fondos de Reservas y Bio (opcionales; se aplican aunque el bloque "demo" esté incompleto):');
  lines.push(`  - Fondo de Reservas (campo raíz branding_background_url): ${image(form.demo.brandingBackground)}`);
  lines.push(`  - Fondo de Bio (campo raíz bio_background_url): ${image(form.demo.bioBackground)}`);
  lines.push('');
  lines.push('- Plantilla demo (opcional; incluir el bloque "demo" SOLO si TODOS estos datos están completos):');
  lines.push('  - Todas las URLs demo deben ser HTTPS de images.unsplash.com o images.pexels.com.');
  lines.push('  - Branding: fondo demo = usar el mismo "Fondo de Reservas" de arriba.');
  lines.push('  - Bio: fondo demo = usar el mismo "Fondo de Bio" de arriba.');
  lines.push('  - Galería demo: usar exactamente las 6 URLs de "Imágenes para la galería" solo si son HTTPS de images.unsplash.com o images.pexels.com; si no hay 6 o no cumplen, NO generar demo.');
  lines.push('  - Productos demo (exactamente 3; nombre, descripción, precio numérico, imagen principal y hasta 4 imágenes adicionales):');
  form.demo.products.forEach((product, index) => {
    const extraImages = splitList(product.images.filter(Boolean).join('\n')) || 'sin imágenes adicionales';
    lines.push(`    Producto demo-${index + 1}:`);
    lines.push(`      - Nombre: ${value(product.name)}`);
    lines.push(`      - Descripción: ${value(product.description)}`);
    lines.push(`      - Precio (número, sin símbolo de moneda): ${product.price.trim() || 'sin precio (NO generar bloque demo)'}`);
    lines.push(`      - Imagen principal: ${image(product.image)}`);
    lines.push(`      - Imágenes adicionales: ${extraImages}`);
  });
  lines.push('  - Fondo de landing demo: usar la misma URL de "Fondo de cabecera" de Imágenes y videos para el sitio web.');
  lines.push('  - Aunque NO generes la propiedad "demo", incluí siempre en la raíz del JSON los campos "branding_background_url" y "bio_background_url" con las URLs de fondos de arriba que estén completas (o null si no hay).');
  lines.push('  - Si falta cualquiera de los datos mínimos del demo (alguno de los fondos, 6 URLs en "Imágenes para la galería", o los 3 productos con nombre, descripción, precio numérico e imagen principal), NO incluyas la propiedad "demo" en el JSON.');
  lines.push('');
  lines.push('- Secciones que querés en la landing:');
  lines.push('  - Cabecera: sí (siempre)');
  lines.push('  - Portada principal: sí (siempre)');
  for (const option of SECTION_OPTIONS) {
    lines.push(`  - ${option.label}: ${form.sections[option.key] ? 'sí' : 'no'}`);
  }
  lines.push('  - Pie de página: sí (siempre)');
  lines.push('  - El banner promocional es decorativo: no lleva botón ni enlace.');
  if (form.sections.map) {
    lines.push(`- Mapa: ${value(form.mapInfo, 'dejar vacío para cargarlo desde el constructor')}`);
  }
  lines.push('');

  lines.push('- Servicios o tratamientos (nombre + descripción):');
  const services = form.services.filter(service => service.name.trim() || service.description.trim());
  if (services.length === 0) {
    lines.push('  - Sin servicios cargados.');
  } else {
    services.forEach((service, index) => {
      const parts = [service.name.trim(), service.description.trim()].filter(Boolean);
      lines.push(`  ${index + 1}. ${parts.join(' — ')}`);
    });
  }
  lines.push('');

  lines.push('- Beneficios o diferenciadores:');
  const benefits = form.benefits.split('\n').map(item => item.trim()).filter(Boolean);
  if (benefits.length === 0) {
    lines.push('  - Sin beneficios cargados.');
  } else {
    benefits.forEach((benefit, index) => lines.push(`  ${index + 1}. ${benefit}`));
  }
  lines.push('');

  lines.push('- Planes o paquetes (nombre + detalle + precio opcional):');
  const plans = form.plans.filter(plan => plan.name.trim() || plan.detail.trim() || plan.price.trim());
  if (plans.length === 0) {
    lines.push('  - Sin planes cargados.');
  } else {
    plans.forEach((plan, index) => {
      const parts = [plan.name.trim(), plan.detail.trim(), plan.price.trim()].filter(Boolean);
      lines.push(`  ${index + 1}. ${parts.join(' — ')}`);
    });
  }
  lines.push('');

  lines.push('- Preguntas frecuentes reales (pregunta + respuesta):');
  const faqs = form.faqs.filter(faq => faq.question.trim() || faq.answer.trim());
  if (faqs.length === 0) {
    lines.push('  - Sin preguntas cargadas.');
  } else {
    faqs.forEach((faq, index) => {
      const parts = [faq.question.trim(), faq.answer.trim()].filter(Boolean);
      lines.push(`  ${index + 1}. ${parts.join(' — ')}`);
    });
  }
  lines.push('');

  lines.push(`- Testimonios reales (nombre + texto + puntuación): ${value(form.testimonials, 'no incluir')}`);
  lines.push(`- WhatsApp: ${value(form.whatsapp)}`);
  lines.push(`- Email: ${value(form.email)}`);
  lines.push(`- Dirección: ${value(form.address)}`);
  lines.push(`- Link de Google Maps (opcional): ${value(form.mapsUrl)}`);
  lines.push(`- Instagram: ${value(form.instagram)}`);
  lines.push(`- Facebook: ${value(form.facebook)}`);
  lines.push(`- Otras redes: ${value(form.otherSocials)}`);

  return lines.join('\n');
}

function buildCombinedPromptText(formText: string, promptText: string): string {
  const formBody = formText
    .replace(/^# DATOS DEL CLIENTE\s*/i, '')
    .replace(/^Compartí este formulario junto con el prompt de BioWebLink para generar la plantilla JSON\.\s*/i, '')
    .trim();

  const dataStart = promptText.indexOf('### DATOS DEL CLIENTE');
  const objectiveStart = promptText.indexOf('### OBJETIVO', dataStart);
  const promptStart = promptText.indexOf('## PROMPT');
  if (dataStart === -1 || objectiveStart === -1 || promptStart === -1) {
    return `${formText}\n\n---\n\n${promptText}`;
  }

  const title = promptText
    .split(/\r?\n/)
    .map(line => line.replace(/^\uFEFF/, '').trim())
    .find(line => line.startsWith('# ')) || '';
  const promptHead = promptText.slice(promptStart, dataStart).trim();
  const promptRest = promptText.slice(objectiveStart).trim();

  return [
    title,
    promptHead,
    `### DATOS DEL CLIENTE\n\n${formBody}`,
    promptRest,
  ].filter(Boolean).join('\n\n');
}

function readLocalForm(storageKey: string, fallback: FormState): { form: FormState; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { form: fallback, hadSaved: false };
    const parsed = JSON.parse(raw) as Partial<FormState>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { form: fallback, hadSaved: false };
    }
    return { form: mergeWithDefaults(parsed, fallback), hadSaved: true };
  } catch {
    return { form: fallback, hadSaved: false };
  }
}

function hasMeaningfulForm(form: FormState, businessName?: string): boolean {
  return JSON.stringify(form) !== JSON.stringify(createDefaultForm(businessName));
}

export function ClientFormPage({ businessId, businessName, slug }: ClientFormPageProps) {
  const storageKey = `bioweblink_client_form_v1_${businessId || 'default'}`;
  const businessNameRef = useRef(businessName);
  businessNameRef.current = businessName;
  const [form, setForm] = useState<FormState>(() =>
    readLocalForm(storageKey, createDefaultForm(businessName)).form,
  );
  const [hydrated, setHydrated] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const persistedFormRef = useRef('');

  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    const fallback = createDefaultForm(businessNameRef.current);
    const local = readLocalForm(storageKey, fallback);

    if (!businessId) {
      persistedFormRef.current = JSON.stringify(local.form);
      setHydrated(true);
      return;
    }

    (async () => {
      let serverForm: Partial<FormState> | null = null;
      try {
        const { data, error } = await authInvoke('admin-manage-landing', { action: 'get_client_form' });
        if (!error && data?.success && data.form && typeof data.form === 'object' && !Array.isArray(data.form)) {
          serverForm = data.form as Partial<FormState>;
        }
      } catch {
        // Sin conexión: seguimos con lo guardado en el navegador.
      }
      if (cancelled) return;

      if (serverForm) {
        const merged = mergeWithDefaults(serverForm, fallback);
        persistedFormRef.current = JSON.stringify(merged);
        setForm(merged);
        try {
          localStorage.setItem(storageKey, JSON.stringify(merged));
        } catch {
          // Si el navegador bloquea localStorage, el formulario sigue funcionando en memoria.
        }
      } else {
        persistedFormRef.current = JSON.stringify(local.form);
        if (local.hadSaved && hasMeaningfulForm(local.form, businessNameRef.current)) {
          authInvoke('admin-manage-landing', { action: 'save_client_form', form: local.form }).catch(() => {});
        }
      }
      setHydrated(true);
    })();

    return () => { cancelled = true; };
  }, [businessId, storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(form));
    } catch {
      // Si el navegador bloquea localStorage, el formulario sigue funcionando en memoria.
    }
    setSavedNotice(true);
    const timer = window.setTimeout(() => setSavedNotice(false), 1200);
    return () => window.clearTimeout(timer);
  }, [form, storageKey, hydrated]);

  useEffect(() => {
    if (!hydrated || !businessId) return;
    const serialized = JSON.stringify(form);
    if (serialized === persistedFormRef.current) return;
    const timer = window.setTimeout(() => {
      authInvoke('admin-manage-landing', { action: 'save_client_form', form })
        .then(({ error }) => {
          if (!error) persistedFormRef.current = serialized;
        })
        .catch(() => {});
    }, 900);
    return () => window.clearTimeout(timer);
  }, [form, hydrated, businessId]);

  const formText = useMemo(() => buildFormText(form), [form]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const updateImage = (key: keyof FormState['images'], value: string) => {
    setForm(prev => ({ ...prev, images: { ...prev.images, [key]: value } }));
  };

  const updateImageList = (
    key: 'services' | 'gallery' | 'plans',
    count: number,
    index: number,
    value: string,
  ) => {
    setForm(prev => {
      const lines = prev.images[key].split(/\r?\n/);
      const next = Array.from({ length: Math.max(count, lines.length) }, (_, i) => lines[i] || '');
      next[index] = value;
      return { ...prev, images: { ...prev.images, [key]: next.join('\n') } };
    });
  };

  const serviceImages = listSlots(form.images.services, 6);
  const galleryImages = listSlots(form.images.gallery, 6);
  const planImages = listSlots(form.images.plans, 3);

  const updateDivider = (key: keyof FormState['dividers'], value: DividerChoice) => {
    setForm(prev => ({ ...prev, dividers: { ...prev.dividers, [key]: value } }));
  };

  const updateDecor = (key: DecorSectionKey, patch: Partial<SectionDecorState>) => {
    setForm(prev => ({ ...prev, decor: { ...prev.decor, [key]: { ...prev.decor[key], ...patch } } }));
  };

  const toggleSection = (key: keyof FormState['sections']) => {
    setForm(prev => ({ ...prev, sections: { ...prev.sections, [key]: !prev.sections[key] } }));
  };

  const updateDemoField = (key: keyof Omit<DemoFormState, 'products'>, value: string) => {
    setForm(prev => ({ ...prev, demo: { ...prev.demo, [key]: value } }));
  };

  const updateDemoProduct = (index: number, key: keyof Omit<DemoProductItem, 'images'>, value: string) => {
    setForm(prev => {
      const products = [...prev.demo.products];
      products[index] = { ...products[index], [key]: value };
      return { ...prev, demo: { ...prev.demo, products } };
    });
  };

  const updateDemoProductImage = (productIndex: number, imageIndex: number, value: string) => {
    setForm(prev => {
      const products = [...prev.demo.products];
      const images = [...products[productIndex].images];
      images[imageIndex] = value;
      products[productIndex] = { ...products[productIndex], images };
      return { ...prev, demo: { ...prev.demo, products } };
    });
  };

  const addService = () => {
    setForm(prev => ({ ...prev, services: [...prev.services, { name: '', description: '' }] }));
  };
  const updateService = (index: number, key: keyof ServiceItem, value: string) => {
    setForm(prev => {
      const services = [...prev.services];
      services[index] = { ...services[index], [key]: value };
      return { ...prev, services };
    });
  };
  const removeService = (index: number) => {
    setForm(prev => ({ ...prev, services: prev.services.filter((_, i) => i !== index) }));
  };

  const addPlan = () => {
    setForm(prev => ({ ...prev, plans: [...prev.plans, { name: '', detail: '', price: '' }] }));
  };
  const updatePlan = (index: number, key: keyof PlanItem, value: string) => {
    setForm(prev => {
      const plans = [...prev.plans];
      plans[index] = { ...plans[index], [key]: value };
      return { ...prev, plans };
    });
  };
  const removePlan = (index: number) => {
    setForm(prev => ({ ...prev, plans: prev.plans.filter((_, i) => i !== index) }));
  };

  const addFaq = () => {
    setForm(prev => ({ ...prev, faqs: [...prev.faqs, { question: '', answer: '' }] }));
  };
  const updateFaq = (index: number, key: keyof FaqItem, value: string) => {
    setForm(prev => {
      const faqs = [...prev.faqs];
      faqs[index] = { ...faqs[index], [key]: value };
      return { ...prev, faqs };
    });
  };
  const removeFaq = (index: number) => {
    setForm(prev => ({ ...prev, faqs: prev.faqs.filter((_, i) => i !== index) }));
  };

  const handleDownload = async () => {
    try {
      const response = await fetch('/prompt-cliente-plantilla.md', { cache: 'force-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const promptText = await response.text();
      const blob = new Blob([buildCombinedPromptText(formText, promptText)], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `formulario-y-prompt-ia-${(slug || 'landing').replace(/[^a-z0-9-_]+/gi, '-')}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('No se pudo descargar el formulario.');
    }
  };

  const inputClass = 'h-11 rounded-xl';

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileText className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold font-display text-foreground">Formulario para generar la web con IA</h3>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={handleDownload} className="gap-1.5">
          <Download className="h-4 w-4" />
          Descargar formulario + prompt IA
        </Button>
        <span className={`text-xs transition-opacity ${savedNotice ? 'opacity-100' : 'opacity-0'} text-muted-foreground`}>
          Guardado automático
        </span>
      </div>

      <Card>
        <CardContent className="p-6 space-y-5">
          <h4 className="text-base font-medium text-foreground">Datos del negocio</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">Profesión o rubro</label>
              <Input value={form.profession} onChange={e => update('profession', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="Ej: odontología, estética, abogados" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Nombre del negocio o marca</label>
              <Input value={form.businessName} onChange={e => update('businessName', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Ciudad y país</label>
              <Input value={form.location} onChange={e => update('location', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Público objetivo</label>
              <Input value={form.audience} onChange={e => update('audience', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Propuesta de valor principal</label>
              <textarea
                value={form.valueProposition}
                onChange={e => update('valueProposition', e.target.value)}
                rows={2}
                placeholder="Qué ofrecés y por qué deberían elegirte"
                className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Tono de comunicación</label>
              <select value={form.tone} onChange={e => update('tone', e.target.value)} className={`mt-1.5 w-full border border-input bg-background px-3 text-sm ${inputClass}`}>
                <option value="">Elegir automáticamente</option>
                <option value="elegante">Elegante</option>
                <option value="cálido">Cálido</option>
                <option value="moderno">Moderno</option>
                <option value="minimalista">Minimalista</option>
                <option value="energético">Energético</option>
                <option value="técnico">Técnico</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Estilo visual deseado</label>
              <select value={form.visualStyle} onChange={e => update('visualStyle', e.target.value)} className={`mt-1.5 w-full border border-input bg-background px-3 text-sm ${inputClass}`}>
                <option value="">Elegir automáticamente</option>
                <option value="claro">Claro</option>
                <option value="oscuro">Oscuro</option>
                <option value="natural">Natural</option>
                <option value="premium">Premium</option>
                <option value="colorido">Colorido</option>
                <option value="minimalista">Minimalista</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Paleta de colores preferida</label>
              <Input value={form.palette} onChange={e => update('palette', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="Colores HEX separados por coma o dejar vacío para elegir automáticamente" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Palabras clave</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Escribí las palabras o frases por las que te gustaría que te encuentren en los buscadores, separadas por coma.
            </p>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Palabras clave</label>
            <Input
              value={form.keywords}
              onChange={e => update('keywords', e.target.value)}
              className={`mt-1.5 ${inputClass}`}
              placeholder="tatuajes, blackwork, Buenos Aires"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Diseño de cabecera</h4>
            <p className="text-xs text-muted-foreground mt-1">Elegí cómo querés que se vea la parte superior de tu página.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {HEADER_OPTIONS.map(option => {
              const selected = form.headerDesign === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => update('headerDesign', option.value)}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                    selected ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-border hover:bg-muted/40'
                  }`}
                >
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}`}>
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-foreground">{option.title}</span>
                    <span className="block text-xs text-muted-foreground mt-0.5">{option.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Texturas de fondo y degradados</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Elegí sección por sección si querés cuadrícula, puntos o ambos, y si aplicás degradado de fondo.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">Color de líneas de cuadrícula</label>
              <div className="mt-1.5">
                <ColorField
                  value={form.patternGridColor}
                  fallback={DEFAULT_PATTERN_GRID_COLOR}
                  placeholder={DEFAULT_PATTERN_GRID_COLOR}
                  onChange={value => update('patternGridColor', value)}
                  swatchClassName="h-9 w-9"
                  inputClassName="h-9 w-32 font-mono text-xs"
                  ariaLabel="Color de líneas de cuadrícula"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Color de puntos</label>
              <div className="mt-1.5">
                <ColorField
                  value={form.patternDotsColor}
                  fallback={DEFAULT_PATTERN_DOTS_COLOR}
                  placeholder={DEFAULT_PATTERN_DOTS_COLOR}
                  onChange={value => update('patternDotsColor', value)}
                  swatchClassName="h-9 w-9"
                  inputClassName="h-9 w-32 font-mono text-xs"
                  ariaLabel="Color de puntos"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de cuadrícula</label>
              <div className="mt-1.5">
                <ColorField
                  value={form.patternGridBgColor}
                  fallback={DEFAULT_PATTERN_GRID_BG_COLOR}
                  placeholder={DEFAULT_PATTERN_GRID_BG_COLOR}
                  onChange={value => update('patternGridBgColor', value)}
                  swatchClassName="h-9 w-9"
                  inputClassName="h-9 w-32 font-mono text-xs"
                  ariaLabel="Fondo de cuadrícula"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de puntos</label>
              <div className="mt-1.5">
                <ColorField
                  value={form.patternDotsBgColor}
                  fallback={DEFAULT_PATTERN_DOTS_BG_COLOR}
                  placeholder={DEFAULT_PATTERN_DOTS_BG_COLOR}
                  onChange={value => update('patternDotsBgColor', value)}
                  swatchClassName="h-9 w-9"
                  inputClassName="h-9 w-32 font-mono text-xs"
                  ariaLabel="Fondo de puntos"
                />
              </div>
            </div>
          </div>
          <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_190px_120px] gap-3 px-3 text-xs font-medium text-muted-foreground">
            <span>Sección</span>
            <span>Textura</span>
            <span className="text-center">Degradado</span>
          </div>
          <div className="space-y-2">
            {DECOR_SECTION_OPTIONS.map(option => {
              const decor = form.decor[option.key];
              return (
                <div
                  key={option.key}
                  className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[minmax(0,1fr)_190px_120px] sm:items-center"
                >
                  <span className="text-sm font-medium text-foreground">{option.label}</span>
                  <select
                    value={decor.pattern}
                    onChange={e => updateDecor(option.key, { pattern: e.target.value as PatternChoice })}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
                  >
                    {PATTERN_OPTIONS.map(pattern => (
                      <option key={pattern.value} value={pattern.value}>{pattern.label}</option>
                    ))}
                  </select>
                  <label className={`flex items-center justify-center gap-2 text-xs sm:text-sm ${option.gradient ? 'cursor-pointer text-foreground' : 'cursor-not-allowed text-muted-foreground'}`}>
                    <input
                      type="checkbox"
                      checked={option.gradient && decor.gradient}
                      disabled={!option.gradient}
                      onChange={() => updateDecor(option.key, { gradient: !decor.gradient })}
                      className="h-4 w-4 accent-primary"
                    />
                    {option.gradient ? (decor.gradient ? 'Sí' : 'No') : 'No disponible'}
                  </label>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div>
            <h4 className="text-base font-medium text-foreground">Separadores entre secciones</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Elegí la forma de la curva que une Hero con Nosotros y CTA con Pie de Página. La altura y el color se ajustan después en Constructor → Separadores.
            </p>
          </div>
          {DIVIDER_POSITIONS.map((position, index) => (
            <div key={position.key} className={`space-y-2 ${index > 0 ? 'border-t border-border pt-4' : ''}`}>
              <div>
                <span className="block text-sm font-medium text-foreground">{position.title}</span>
                <span className="block text-xs text-muted-foreground">{position.description}</span>
              </div>
              <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                {DIVIDER_OPTIONS.map(option => {
                  const selected = form.dividers[position.key] === option.id;
                  return (
                    <button
                      key={option.id || 'none'}
                      type="button"
                      onClick={() => updateDivider(position.key, option.id)}
                      className={`rounded-xl border p-2 text-left transition-all ${
                        selected ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-border hover:bg-muted/40'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-foreground">{option.label}</span>
                        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}`}>
                          {selected && <Check className="h-2.5 w-2.5" />}
                        </span>
                      </span>
                      {option.path ? (
                        <svg
                          viewBox={DIVIDER_VIEWBOX}
                          preserveAspectRatio="none"
                          focusable="false"
                          aria-hidden="true"
                          className="mt-2 block h-8 w-full rounded-md bg-muted"
                        >
                          <path d={option.path} className={selected ? 'fill-primary' : 'fill-muted-foreground/50'} />
                        </svg>
                      ) : (
                        <span className="mt-2 flex h-8 items-center justify-center rounded-md bg-muted">
                          <span className="h-px w-8 bg-muted-foreground/50" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Imágenes y videos para el sitio web (opcional)</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Si no tenés una URL ahora, dejá el campo vacío: después podés subir las imágenes desde el constructor. Para video, podés dejar el link vacío y completarlo después.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">Video de cabecera (YouTube o Vimeo)</label>
              <Input value={form.images.video} onChange={e => updateImage('video', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://youtube.com/... o vacío" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de cabecera</label>
              <Input value={form.images.heroBackground} onChange={e => updateImage('heroBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Imagen al costado de la cabecera</label>
              <Input value={form.images.heroCover} onChange={e => updateImage('heroCover', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Imagen para "Nosotros"</label>
              <Input value={form.images.about} onChange={e => updateImage('about', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de "Nosotros solo texto"</label>
              <Input value={form.images.aboutTextBackground} onChange={e => updateImage('aboutTextBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Imagen para el servicio principal</label>
              <Input value={form.images.mainService} onChange={e => updateImage('mainService', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Imagen para el CTA final</label>
              <Input value={form.images.cta} onChange={e => updateImage('cta', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo del banner promocional</label>
              <Input value={form.images.bannerBackground} onChange={e => updateImage('bannerBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de la invitación a la tienda</label>
              <Input value={form.images.shopInviteBackground} onChange={e => updateImage('shopInviteBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Imágenes para los servicios</label>
              <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
                {serviceImages.map((url, index) => (
                  <div key={index}>
                    <label className="text-xs text-muted-foreground">Imagen {index + 1}</label>
                    <Input
                      value={url}
                      onChange={e => updateImageList('services', 6, index, e.target.value)}
                      className={`mt-1 ${inputClass}`}
                      placeholder="https://..."
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Imágenes para la galería</label>
              <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
                {galleryImages.map((url, index) => (
                  <div key={index}>
                    <label className="text-xs text-muted-foreground">Imagen {index + 1}</label>
                    <Input
                      value={url}
                      onChange={e => updateImageList('gallery', 6, index, e.target.value)}
                      className={`mt-1 ${inputClass}`}
                      placeholder="https://..."
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Imágenes para los planes</label>
              <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
                {planImages.map((url, index) => (
                  <div key={index}>
                    <label className="text-xs text-muted-foreground">Imagen {index + 1}</label>
                    <Input
                      value={url}
                      onChange={e => updateImageList('plans', 3, index, e.target.value)}
                      className={`mt-1 ${inputClass}`}
                      placeholder="https://..."
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Fondos de Reservas y Bio (opcional)</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Aceptan cualquier URL HTTPS pública y se aplican al pegar el JSON aunque no generes la plantilla demo.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de Reservas</label>
              <Input value={form.demo.brandingBackground} onChange={e => updateDemoField('brandingBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Fondo de Bio</label>
              <Input value={form.demo.bioBackground} onChange={e => updateDemoField('bioBackground', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="https://..." />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div>
            <h4 className="text-base font-medium text-foreground">Plantilla demo: productos y galería</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Opcional. Para que la IA incluya <code>demo</code> tienen que estar completos: los 3 productos con nombre, descripción, precio numérico e imagen principal, y <strong>Imágenes para la galería</strong> con exactamente 6 URLs HTTPS de <code>images.unsplash.com</code> o <code>images.pexels.com</code>. Si falta algo del demo, la IA no debe generar <code>demo</code>; los fondos de Reservas y Bio se aplican igual desde la sección anterior.
            </p>
          </div>

          <div className="space-y-4">
            <span className="block text-sm font-medium text-foreground">Productos demo (exactamente 3)</span>
            {form.demo.products.map((product, index) => (
              <div key={index} className="rounded-xl border border-border p-4 space-y-3">
                <span className="block text-sm font-medium text-foreground">Producto demo-{index + 1}</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input value={product.name} onChange={e => updateDemoProduct(index, 'name', e.target.value)} className={inputClass} placeholder="Nombre" />
                  <Input
                    value={product.price}
                    onChange={e => updateDemoProduct(index, 'price', e.target.value)}
                    className={inputClass}
                    inputMode="decimal"
                    placeholder="Precio numérico (vacío = no generar demo)"
                  />
                  <div className="sm:col-span-2">
                    <Input value={product.description} onChange={e => updateDemoProduct(index, 'description', e.target.value)} className={inputClass} placeholder="Descripción" />
                  </div>
                  <div className="sm:col-span-2">
                    <Input value={product.image} onChange={e => updateDemoProduct(index, 'image', e.target.value)} className={inputClass} placeholder="Imagen principal (URL demo)" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {product.images.map((image, imageIndex) => (
                    <Input
                      key={imageIndex}
                      value={image}
                      onChange={e => updateDemoProductImage(index, imageIndex, e.target.value)}
                      className={inputClass}
                      placeholder={`Imagen adicional ${imageIndex + 1} (opcional, URL demo)`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Secciones que querés en la landing</h4>
            <p className="text-xs text-muted-foreground mt-1">La cabecera, la portada y el pie de página siempre se incluyen.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              <Check className="h-4 w-4 text-primary" /> Cabecera
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              <Check className="h-4 w-4 text-primary" /> Portada principal
            </div>
            {SECTION_OPTIONS.map(option => (
              <label key={option.key} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground cursor-pointer hover:bg-muted/40 transition-colors">
                <input
                  type="checkbox"
                  checked={form.sections[option.key]}
                  onChange={() => toggleSection(option.key)}
                  className="h-4 w-4 accent-primary"
                />
                {option.label}
              </label>
            ))}
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              <Check className="h-4 w-4 text-primary" /> Pie de página
            </div>
          </div>
          {form.sections.map && (
            <div>
              <label className="text-sm font-medium text-foreground">Dirección o link de Google Maps (opcional)</label>
              <Input value={form.mapInfo} onChange={e => update('mapInfo', e.target.value)} className={`mt-1.5 ${inputClass}`} placeholder="Dirección exacta o link de Google Maps" />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-medium text-foreground">Servicios o tratamientos</h4>
              <p className="text-xs text-muted-foreground mt-1">Nombre y descripción.</p>
            </div>
            <Button variant="outline" size="sm" onClick={addService} className="gap-1.5 shrink-0">
              <Plus className="h-4 w-4" /> Agregar
            </Button>
          </div>
          {form.services.length === 0 && (
            <p className="text-xs text-muted-foreground">Todavía no agregaste servicios.</p>
          )}
          {form.services.map((service, index) => (
            <div key={index} className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Servicio {index + 1}</span>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => removeService(index)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="space-y-3">
                <Input value={service.name} onChange={e => updateService(index, 'name', e.target.value)} className={inputClass} placeholder="Nombre del servicio" />
                <Input value={service.description} onChange={e => updateService(index, 'description', e.target.value)} className={inputClass} placeholder="Descripción breve" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Beneficios o diferenciadores</h4>
            <p className="text-xs text-muted-foreground mt-1">Escribí uno por línea.</p>
          </div>
          <textarea
            value={form.benefits}
            onChange={e => update('benefits', e.target.value)}
            rows={4}
            placeholder={'Atención personalizada\nTurnos rápidos\nProfesionales certificados'}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-medium text-foreground">Planes o paquetes</h4>
              <p className="text-xs text-muted-foreground mt-1">Nombre, detalle y precio opcional.</p>
            </div>
            <Button variant="outline" size="sm" onClick={addPlan} className="gap-1.5 shrink-0">
              <Plus className="h-4 w-4" /> Agregar
            </Button>
          </div>
          {form.plans.length === 0 && (
            <p className="text-xs text-muted-foreground">Todavía no agregaste planes.</p>
          )}
          {form.plans.map((plan, index) => (
            <div key={index} className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Plan {index + 1}</span>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => removePlan(index)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input value={plan.name} onChange={e => updatePlan(index, 'name', e.target.value)} className={inputClass} placeholder="Nombre del plan" />
                <Input value={plan.price} onChange={e => updatePlan(index, 'price', e.target.value)} className={inputClass} placeholder="Precio (opcional)" />
                <div className="sm:col-span-2">
                  <Input value={plan.detail} onChange={e => updatePlan(index, 'detail', e.target.value)} className={inputClass} placeholder="Detalle breve" />
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-medium text-foreground">Preguntas frecuentes</h4>
              <p className="text-xs text-muted-foreground mt-1">Preguntas y respuestas reales de tu negocio.</p>
            </div>
            <Button variant="outline" size="sm" onClick={addFaq} className="gap-1.5 shrink-0">
              <Plus className="h-4 w-4" /> Agregar
            </Button>
          </div>
          {form.faqs.length === 0 && (
            <p className="text-xs text-muted-foreground">Todavía no agregaste preguntas frecuentes.</p>
          )}
          {form.faqs.map((faq, index) => (
            <div key={index} className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Pregunta {index + 1}</span>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => removeFaq(index)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <Input value={faq.question} onChange={e => updateFaq(index, 'question', e.target.value)} className={inputClass} placeholder="Pregunta" />
              <textarea
                value={faq.answer}
                onChange={e => updateFaq(index, 'answer', e.target.value)}
                rows={2}
                placeholder="Respuesta"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <h4 className="text-base font-medium text-foreground">Testimonios y contacto</h4>
            <p className="text-xs text-muted-foreground mt-1">Dejá vacíos los datos que no tengas: se pueden completar después.</p>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Testimonios reales (nombre + texto + puntuación)</label>
            <textarea
              value={form.testimonials}
              onChange={e => update('testimonials', e.target.value)}
              rows={3}
              placeholder={'Nombre | Testimonio | 5'}
              className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">WhatsApp</label>
              <Input value={form.whatsapp} onChange={e => update('whatsapp', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Email</label>
              <Input value={form.email} onChange={e => update('email', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Dirección</label>
              <Input value={form.address} onChange={e => update('address', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Link de Google Maps (opcional)</label>
              <Input value={form.mapsUrl} onChange={e => update('mapsUrl', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Instagram</label>
              <Input value={form.instagram} onChange={e => update('instagram', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Facebook</label>
              <Input value={form.facebook} onChange={e => update('facebook', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-foreground">Otras redes</label>
              <Input value={form.otherSocials} onChange={e => update('otherSocials', e.target.value)} className={`mt-1.5 ${inputClass}`} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <p className="text-sm font-medium text-foreground mb-2">Vista previa del formulario</p>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap text-xs font-mono text-foreground/80">{formText}</pre>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <Button onClick={handleDownload} className="gap-1.5">
          <Download className="h-4 w-4" />
          Descargar formulario + prompt IA
        </Button>
      </div>
    </div>
  );
}
