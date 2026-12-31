import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeClientForm } from '../supabase/functions/_shared/client-form.ts';
import { buildRestorePayload } from '../supabase/functions/_shared/restore-backup.ts';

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
