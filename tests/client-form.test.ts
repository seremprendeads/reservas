import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeClientForm } from '../supabase/functions/_shared/client-form.ts';
import { buildRestorePayload } from '../supabase/functions/_shared/restore-backup.ts';

type DerivedForm = {
  businessName: string;
  palette: string;
  visualStyle: string;
  tone: string;
  keywords: string;
  headerDesign: string;
  valueProposition: string;
  patternGridColor: string;
  patternDotsColor: string;
  patternGridBgColor: string;
  patternDotsBgColor: string;
  decor: Record<string, { pattern: string; gradient: boolean }>;
  dividers: { heroAbout: string; ctaFooter: string };
  images: Record<string, string>;
  sections: Record<string, boolean>;
  mapInfo: string;
  services: { name: string; description: string }[];
  benefits: string;
  plans: { name: string; detail: string; price: string }[];
  faqs: { question: string; answer: string }[];
  testimonials: string;
  whatsapp: string;
  email: string;
  address: string;
  mapsUrl: string;
  instagram: string;
  facebook: string;
  otherSocials: string;
  demo: {
    brandingLogo: string;
    brandingBackground: string;
    bioAvatar: string;
    bioBackground: string;
    products: { name: string; description: string; price: string; image: string; images: string[] }[];
  };
};

test('conserva el formulario del cliente en el payload de restauración', () => {
  const form = {
    profession: 'estética',
    businessName: 'ÁUREA',
    decor: { hero: { pattern: 'bg-puntos', gradient: true } },
    images: { heroBackground: 'https://example.com/hero.jpg' },
    sections: { about: true, faq: false },
    services: [{ name: 'Ritual', description: 'Completo' }],
    demo: { products: [{ name: 'Producto', price: '1000', images: ['https://example.com/a.jpg'] }] },
  };

  const payload = buildRestorePayload({
    format: 'bioweblink-backup',
    format_version: 1,
    data: {
      business: { timezone: 'America/Argentina/Buenos_Aires', currency: 'ARS', language: 'es' },
      client_form: form,
      services: [],
      availability_settings: [],
      settings: [],
      bio: { profiles: [], links: [] },
      landing_pages: [],
      shop: { categories: [], products: [] },
      promotions: [],
    },
  });

  assert.deepEqual(payload.client_form, form);
});

test('descarta claves peligrosas del formulario', () => {
  const raw = JSON.parse(
    '{"profession":"x","__proto__":{"polluted":true},"nested":{"constructor":"y","ok":"z"}}',
  ) as Record<string, unknown>;
  const clean = sanitizeClientForm(raw);
  assert.ok(clean);
  assert.equal(clean.profession, 'x');
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  const nested = clean.nested as Record<string, unknown>;
  assert.equal(Object.prototype.hasOwnProperty.call(nested, 'constructor'), false);
  assert.equal(nested.ok, 'z');
});

function demoBackupWithoutForm(clientForm?: unknown) {
  return {
    format: 'bioweblink-backup',
    format_version: 1,
    data: {
      business: { name: 'ÁUREA Estudio', slug: 'aurea', timezone: 'America/Argentina/Buenos_Aires' },
      client_form: clientForm,
      branding: {
        title: 'ÁUREA',
        logo_url: 'https://example.com/logo.png',
        background_image_url: 'https://example.com/branding-bg.jpg',
      },
      legal_info: {
        city: 'Buenos Aires',
        province: 'CABA',
        country: 'Argentina',
      },
      services: [],
      availability_settings: [],
      settings: [],
      bio: {
        profiles: [{
          id: 'profile-1',
          name: 'ÁUREA',
          city: 'Buenos Aires',
          whatsapp: '+54 11 1234-5678',
          social_instagram: 'https://instagram.com/aurea',
          avatar_url: 'https://example.com/avatar.jpg',
          bg_image_url: 'https://example.com/bio-bg.jpg',
        }],
        links: [{ profile_id: 'profile-1', title: 'Turnos', url: 'https://example.com/turnos' }],
      },
      landing_pages: [{
        slug: 'aurea',
        visible_sections: [
          'header', 'hero', 'about', 'about_text', 'main_service', 'secondary_services',
          'why_choose_us', 'faq', 'plans', 'testimonials', 'map', 'footer',
        ],
        theme: {
          primary_color: '#B08968',
          secondary_color: '#6B705C',
          bg_color: '#FAF7F2',
          text_color: '#1F1B16',
          font_heading: 'Playfair Display',
          about_bg_gradient_enabled: '1',
          footer_bg_gradient_enabled: '1',
        },
        sections: {
          header: { logo_title: 'ÁUREA', custom_class: 'bg-cuadricula' },
          hero: {
            hero_template: 'image',
            subtitle: 'Rituales de cuidado personal diseñados para vos.',
            background_image: 'https://example.com/hero-bg.jpg',
            cover_image: 'https://example.com/hero-cover.jpg',
            video_url: 'https://youtube.com/watch?v=123',
            custom_class: 'bg-puntos',
          },
          about: { title: 'Nosotros', description: 'Un espacio para reconectar.', image_url: 'https://example.com/about.jpg' },
          about_text: {
            title: 'Nuestra filosofía',
            text: 'Cada detalle está pensado para vos.',
            background_image: 'https://example.com/about-text-bg.jpg',
          },
          main_service: { title: 'Ritual ÁUREA', description: 'Experiencia completa', image_url: 'https://example.com/main.jpg' },
          secondary_services: {
            items: [
              { title: 'Belleza facial', description: 'Limpieza profunda', image_url: 'https://example.com/s1.jpg' },
              { title: 'Cuidado capilar', description: 'Color y nutrición' },
            ],
          },
          why_choose_us: {
            items: [
              { title: 'Atención personalizada', text: 'Escuchamos tus necesidades.' },
              { title: 'Productos premium', text: 'Marcas profesionales.' },
            ],
            custom_class: 'bg-cuadricula bg-puntos',
          },
          gallery: {
            images: [
              { url: 'https://example.com/g1.jpg' },
              { url: 'https://example.com/g2.jpg' },
            ],
          },
          plans: {
            items: [{ name: 'Ritual Esencial', detail: 'Una pausa', total: '15000', image_url: 'https://example.com/p1.jpg' }],
          },
          testimonials: {
            items: [{ name: 'María L.', text: 'Salí renovada.', rating: 5 }],
          },
          faq: {
            items: [{ question: '¿Cómo reservo?', answer: 'Desde la web o WhatsApp.' }],
          },
          cta: { title: 'Tu momento empieza hoy', description: 'Reservá tu turno.', image_url: 'https://example.com/cta.jpg' },
          map: { address: 'Av. Siempre Viva 123, Buenos Aires', map_url: 'https://maps.google.com/?q=aurea' },
          footer: {
            logo_title: 'ÁUREA',
            address: 'Av. Siempre Viva 123, Buenos Aires',
            whatsapp: '+54 11 1234-5678',
            email: 'hola@aureaestudio.com',
            instagram: 'https://instagram.com/aurea',
            tiktok: 'https://tiktok.com/@aurea',
            background_image: 'https://example.com/footer-bg.jpg',
          },
          seo_marketing: {
            general: {
              keywords: 'rituales, cuidado personal, Buenos Aires',
            },
          },
          advanced: {
            pattern_grid_color: '#33AA99',
            pattern_dots_color: '#FF8800',
            pattern_grid_bg_color: '#0A0B0C',
            pattern_dots_bg_color: '#1D1E1F',
          },
          dividers: {
            hero_about: { enabled: true, shape: 'wave_soft', height: 80, flip: false },
            cta_footer: { enabled: false, shape: 'curve', height: 80, flip: false },
          },
        },
      }],
      shop: {
        categories: [],
        products: [
          {
            demo_key: 'demo-2',
            name: 'Producto 2',
            description: 'Descripción 2',
            price: 2000,
            image: 'https://example.com/prod2.jpg',
            images: ['https://example.com/prod2-a.jpg'],
          },
          {
            demo_key: 'demo-1',
            name: 'Producto 1',
            description: 'Descripción 1',
            price: 1000,
            image: 'https://example.com/prod1.jpg',
            images: ['https://example.com/prod1-a.jpg', 'https://example.com/prod1-b.jpg'],
          },
          {
            demo_key: 'demo-3',
            name: 'Producto 3',
            description: 'Descripción 3',
            price: 3000,
            image: 'https://example.com/prod3.jpg',
            images: [],
          },
        ],
      },
      promotions: [],
    },
  };
}

test('arma el formulario automáticamente desde la plantilla restaurada', () => {
  const payload = buildRestorePayload(demoBackupWithoutForm());
  const form = payload.client_form as unknown as DerivedForm;

  assert.ok(form);
  assert.equal(form.businessName, 'ÁUREA');
  assert.equal(form.palette, '#B08968, #6B705C, #FAF7F2, #1F1B16');
  assert.equal(form.visualStyle, 'claro');
  assert.equal(form.tone, 'elegante');
  assert.equal(form.keywords, 'rituales, cuidado personal, Buenos Aires');
  assert.equal(form.headerDesign, 'image');
  assert.equal(form.valueProposition, 'Rituales de cuidado personal diseñados para vos.');
  assert.equal(form.patternGridColor, '#33AA99');
  assert.equal(form.patternDotsColor, '#FF8800');
  assert.equal(form.patternGridBgColor, '#0A0B0C');
  assert.equal(form.patternDotsBgColor, '#1D1E1F');

  assert.equal(form.decor.header.pattern, 'bg-cuadricula');
  assert.equal(form.decor.hero.pattern, 'bg-puntos');
  assert.equal(form.decor.why_choose_us.pattern, 'bg-cuadricula bg-puntos');
  assert.equal(form.decor.about.gradient, true);
  assert.equal(form.decor.footer.gradient, true);
  assert.equal(form.decor.hero.gradient, false);

  assert.equal(form.dividers.heroAbout, 'wave_soft');
  assert.equal(form.dividers.ctaFooter, '');

  assert.equal(form.images.heroBackground, 'https://example.com/hero-bg.jpg');
  assert.equal(form.images.heroCover, 'https://example.com/hero-cover.jpg');
  assert.equal(form.images.about, 'https://example.com/about.jpg');
  assert.equal(form.images.aboutTextBackground, 'https://example.com/about-text-bg.jpg');
  assert.equal(form.images.mainService, 'https://example.com/main.jpg');
  assert.equal(form.images.services, 'https://example.com/s1.jpg');
  assert.equal(form.images.gallery, 'https://example.com/g1.jpg\nhttps://example.com/g2.jpg');
  assert.equal(form.images.cta, 'https://example.com/cta.jpg');
  assert.equal(form.images.plans, 'https://example.com/p1.jpg');
  assert.equal(form.images.video, 'https://youtube.com/watch?v=123');
  assert.equal(form.images.logo, 'https://example.com/logo.png');

  assert.equal(form.sections.about, true);
  assert.equal(form.sections.main_service, true);
  assert.equal(form.sections.gallery, false);
  assert.equal(form.sections.banner, false);
  assert.equal(form.sections.shop_invite, false);
  assert.equal(form.sections.maintenance, false);

  assert.equal(form.mapInfo, 'Av. Siempre Viva 123, Buenos Aires');
  assert.deepEqual(form.services, [
    { name: 'Belleza facial', description: 'Limpieza profunda' },
    { name: 'Cuidado capilar', description: 'Color y nutrición' },
  ]);
  assert.match(form.benefits, /Atención personalizada: Escuchamos tus necesidades\./);
  assert.deepEqual(form.plans, [{ name: 'Ritual Esencial', detail: 'Una pausa', price: '15000' }]);
  assert.deepEqual(form.faqs, [{ question: '¿Cómo reservo?', answer: 'Desde la web o WhatsApp.' }]);
  assert.equal(form.testimonials, 'María L. | Salí renovada. | 5');

  assert.equal(form.whatsapp, '+54 11 1234-5678');
  assert.equal(form.email, 'hola@aureaestudio.com');
  assert.equal(form.address, 'Av. Siempre Viva 123, Buenos Aires');
  assert.equal(form.mapsUrl, 'https://maps.google.com/?q=aurea');
  assert.equal(form.instagram, 'https://instagram.com/aurea');
  assert.equal(form.facebook, '');
  assert.match(form.otherSocials, /https:\/\/tiktok\.com\/@aurea/);
  assert.match(form.otherSocials, /Turnos: https:\/\/example\.com\/turnos/);

  assert.equal(form.demo.brandingLogo, 'https://example.com/logo.png');
  assert.equal(form.demo.brandingBackground, 'https://example.com/branding-bg.jpg');
  assert.equal(form.demo.bioAvatar, 'https://example.com/avatar.jpg');
  assert.equal(form.demo.bioBackground, 'https://example.com/bio-bg.jpg');
  assert.equal(form.demo.products.length, 3);
  assert.deepEqual(form.demo.products.map((product) => product.name), [
    'Producto 1', 'Producto 2', 'Producto 3',
  ]);
  assert.equal(form.demo.products[0].price, '1000');
  assert.deepEqual(form.demo.products[0].images, [
    'https://example.com/prod1-a.jpg', 'https://example.com/prod1-b.jpg', '', '',
  ]);
});

test('reemplaza un formulario guardado con valores por defecto por el derivado de la plantilla', () => {
  const defaultForm = {
    profession: '',
    businessName: '',
    headerDesign: 'auto',
    decor: {},
    dividers: {},
    images: {},
    sections: { about: true, faq: true },
    services: [],
    plans: [],
    faqs: [],
    demo: { products: [] },
  };
  const payload = buildRestorePayload(demoBackupWithoutForm(defaultForm));
  const form = payload.client_form as Record<string, unknown>;
  assert.equal(form.businessName, 'ÁUREA');
  assert.equal(form.headerDesign, 'image');
});

test('conserva el fondo de Bio con el alias background_image_url', () => {
  const backup = demoBackupWithoutForm();
  const profile = backup.data.bio.profiles[0];
  profile.bg_image_url = '';
  profile.bg_type = '';
  Object.assign(profile, { background_image_url: 'https://example.com/bio-bg-alias.jpg' });

  const payload = buildRestorePayload(backup);
  const restored = (payload.bio_profiles as Record<string, unknown>[])[0];
  const form = payload.client_form as Record<string, unknown>;
  const demo = form.demo as Record<string, unknown>;

  assert.equal(restored.bg_type, 'image');
  assert.equal(restored.bg_image_url, 'https://example.com/bio-bg-alias.jpg');
  assert.equal(demo.bioBackground, 'https://example.com/bio-bg-alias.jpg');
});

test('ignora un client_form inválido sin romper la restauración', () => {
  const payload = buildRestorePayload({
    format: 'bioweblink-backup',
    format_version: 1,
    data: {
      client_form: 'no es un objeto',
      services: [],
      availability_settings: [],
      settings: [],
      bio: { profiles: [], links: [] },
      landing_pages: [],
      shop: { categories: [], products: [] },
      promotions: [],
    },
  });

  assert.equal('client_form' in payload, false);
});
