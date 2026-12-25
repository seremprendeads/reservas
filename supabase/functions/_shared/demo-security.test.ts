import {
  DEMO_MAX_EXTRA_PRODUCT_IMAGES,
  DEMO_GALLERY_COUNT,
  DEMO_PRODUCT_KEYS,
  isAllowedDemoImageUrl,
  normalizeDemoImageUrl,
  parseDemoTemplateJson,
  validateDemoTemplate,
} from "./demo-security.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEquals(actual: unknown, expected: unknown, label = "assertEquals") {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${label}: esperado ${b}, recibido ${a}`);
}

function demoUrl(index: number): string {
  return `https://images.unsplash.com/photo-${index}?auto=format&fit=crop&w=1200&q=80`;
}

function makeRawDemo(overrides: Record<string, unknown> = {}) {
  return {
    template: "creative",
    visible_sections: ["header", "hero", "gallery", "footer"],
    theme: {},
    sections: {
      gallery: {
        images: Array.from({ length: DEMO_GALLERY_COUNT }, (_, index) => ({
          url: demoUrl(100 + index),
          title: `Galería ${index + 1}`,
          description: `Descripción ${index + 1}`,
        })),
      },
    },
    demo: {
      landing: {
        logo_url: demoUrl(1),
        background_image_url: demoUrl(2),
        gallery: Array.from({ length: DEMO_GALLERY_COUNT }, (_, index) => ({
          url: demoUrl(100 + index),
          title: `Galería ${index + 1}`,
          description: `Descripción ${index + 1}`,
        })),
      },
      branding: {
        logo_url: demoUrl(3),
        background_image_url: demoUrl(4),
      },
      bio: {
        avatar_url: demoUrl(5),
        bg_image_url: demoUrl(6),
      },
      products: DEMO_PRODUCT_KEYS.map((demo_key, index) => ({
        demo_key,
        name: `Producto ${index + 1}`,
        description: `Descripción del producto ${index + 1}`,
        price: 1000 * (index + 1),
        image: demoUrl(200 + index * 10),
        images: [demoUrl(200 + index * 10 + 1), demoUrl(200 + index * 10 + 2)],
      })),
    },
    ...overrides,
  };
}

Deno.test("allowlist demo acepta solo HTTPS de Unsplash y Pexels", () => {
  assert(isAllowedDemoImageUrl(demoUrl(1)), "debe aceptar images.unsplash.com");
  assert(isAllowedDemoImageUrl("https://images.pexels.com/photos/123/pexels-photo.jpeg"), "debe aceptar images.pexels.com");
  assertEquals(normalizeDemoImageUrl("  https://images.unsplash.com/photo-1  "), "https://images.unsplash.com/photo-1");
});

Deno.test("normalizeDemoImageUrl rechaza hosts, protocolos y caracteres no permitidos", () => {
  const rejected = [
    "http://images.unsplash.com/photo-1",
    "https://plus.unsplash.com/photo-1",
    "https://pixabay.com/photo-1",
    "https://images.unsplash.com.evil.com/photo-1",
    "https://user:pass@images.unsplash.com/photo-1",
    "https://images.unsplash.com:8443/photo-1",
    "https://images.unsplash.com/photo-1\\evil",
    "javascript:alert(1)",
    "data:image/png;base64,abc",
    "blob:https://images.unsplash.com/abc",
    "",
  ];
  for (const url of rejected) {
    assert(!isAllowedDemoImageUrl(url), `debe rechazar ${url}`);
  }
});

Deno.test("validateDemoTemplate acepta un bloque demo completo", () => {
  const result = validateDemoTemplate(makeRawDemo());
  assert(result.ok, result.ok ? "" : result.error);
  assertEquals(result.value.landing.gallery.length, DEMO_GALLERY_COUNT);
  assertEquals(result.value.products.length, 3);
  assertEquals(result.value.products.map((product) => product.demo_key), [...DEMO_PRODUCT_KEYS]);
  assertEquals(result.value.products[0].images.length, 2);
});

Deno.test("validateDemoTemplate usa sections.gallery.images como fallback de la galería", () => {
  const raw = makeRawDemo();
  (raw.demo.landing as Record<string, unknown>).gallery = undefined;
  const result = validateDemoTemplate(raw);
  assert(result.ok, result.ok ? "" : result.error);
  assertEquals(result.value.landing.gallery.length, DEMO_GALLERY_COUNT);
  assertEquals(result.value.landing.gallery[0].title, "Galería 1");
});

Deno.test("validateDemoTemplate exige exactamente 6 imágenes de galería únicas", () => {
  const tooFew = makeRawDemo();
  tooFew.demo.landing.gallery = tooFew.demo.landing.gallery.slice(0, 5);
  assert(!validateDemoTemplate(tooFew).ok, "debe rechazar 5 imágenes");

  const tooMany = makeRawDemo();
  tooMany.demo.landing.gallery.push({ url: demoUrl(999), title: "", description: "" });
  assert(!validateDemoTemplate(tooMany).ok, "debe rechazar 7 imágenes");

  const duplicated = makeRawDemo();
  duplicated.demo.landing.gallery[1] = { ...duplicated.demo.landing.gallery[0] };
  assert(!validateDemoTemplate(duplicated).ok, "debe rechazar URLs repetidas");
});

Deno.test("validateDemoTemplate exige branding y Bio completos con URLs demo", () => {
  const noBranding = makeRawDemo();
  (noBranding.demo as Record<string, unknown>).branding = undefined;
  assert(!validateDemoTemplate(noBranding).ok, "debe rechazar branding ausente");

  const badBio = makeRawDemo();
  badBio.demo.bio.bg_image_url = "https://pixabay.com/photo-1";
  assert(!validateDemoTemplate(badBio).ok, "debe rechazar fondo de Bio fuera de allowlist");

  const aliasBio = makeRawDemo();
  const aliasBioFields = aliasBio.demo.bio as Record<string, unknown>;
  aliasBioFields.bg_image_url = undefined;
  aliasBioFields.background_image_url = demoUrl(6);
  assert(validateDemoTemplate(aliasBio).ok, "debe aceptar el alias background_image_url");
});

Deno.test("validateDemoTemplate exige 3 productos demo-1, demo-2 y demo-3", () => {
  const twoProducts = makeRawDemo();
  twoProducts.demo.products = twoProducts.demo.products.slice(0, 2);
  assert(!validateDemoTemplate(twoProducts).ok, "debe rechazar 2 productos");

  const repeatedKey = makeRawDemo();
  repeatedKey.demo.products[1].demo_key = "demo-1";
  assert(!validateDemoTemplate(repeatedKey).ok, "debe rechazar demo_key repetido");

  const invalidKey = makeRawDemo();
  (invalidKey.demo.products[0] as { demo_key: string }).demo_key = "demo-4";
  assert(!validateDemoTemplate(invalidKey).ok, "debe rechazar demo_key inválido");
});

Deno.test("validateDemoTemplate valida precio, imagen principal y adicionales", () => {
  const stringPrice = makeRawDemo();
  stringPrice.demo.products[0].price = "15000" as unknown as number;
  assert(!validateDemoTemplate(stringPrice).ok, "debe rechazar precio string");

  const negativePrice = makeRawDemo();
  negativePrice.demo.products[0].price = -1;
  assert(!validateDemoTemplate(negativePrice).ok, "debe rechazar precio negativo");

  const tooManyImages = makeRawDemo();
  tooManyImages.demo.products[0].images = Array.from(
    { length: DEMO_MAX_EXTRA_PRODUCT_IMAGES + 1 },
    (_, index) => demoUrl(500 + index),
  );
  assert(!validateDemoTemplate(tooManyImages).ok, "debe rechazar más de 4 adicionales");

  const repeatedMain = makeRawDemo();
  repeatedMain.demo.products[0].images = [repeatedMain.demo.products[0].image];
  assert(!validateDemoTemplate(repeatedMain).ok, "debe rechazar principal repetida en adicionales");

  const badImage = makeRawDemo();
  badImage.demo.products[0].image = "https://example.com/photo.jpg";
  assert(!validateDemoTemplate(badImage).ok, "debe rechazar imagen principal fuera de allowlist");

  const rounded = makeRawDemo();
  rounded.demo.products[0].price = 10.129;
  const result = validateDemoTemplate(rounded);
  assert(result.ok, result.ok ? "" : result.error);
  assertEquals(result.value.products[0].price, 10.13);
});

Deno.test("parseDemoTemplateJson distingue plantilla legacy de demo inválido", () => {
  const noDemo = parseDemoTemplateJson(JSON.stringify({ template: "creative", sections: {} }));
  assert(noDemo.ok, noDemo.ok ? "" : noDemo.error);
  assert(noDemo.demo === null, "sin demo debe devolver null");

  const nullDemo = parseDemoTemplateJson(JSON.stringify({ template: "creative", demo: null }));
  assert(nullDemo.ok, nullDemo.ok ? "" : nullDemo.error);
  assert(nullDemo.demo === null, "demo null debe devolver null");

  const emptyDemo = parseDemoTemplateJson(JSON.stringify({ template: "creative", demo: {} }));
  assert(!emptyDemo.ok, "demo vacío debe fallar");

  const invalidJson = parseDemoTemplateJson("{");
  assert(!invalidJson.ok, "JSON inválido debe fallar");

  const empty = parseDemoTemplateJson("   ");
  assert(!empty.ok, "texto vacío debe fallar");

  const valid = parseDemoTemplateJson(JSON.stringify(makeRawDemo()));
  assert(valid.ok, valid.ok ? "" : valid.error);
  assert(valid.demo !== null, "demo válido debe devolver el bloque");
});
