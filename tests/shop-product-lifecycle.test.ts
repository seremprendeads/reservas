import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildDuplicateProductPayload,
  purgeProductFromTrash,
  purgeTrashProducts,
} from '../src/modules/shop/admin/product-lifecycle.ts';
import type { Product } from '../src/modules/shop/types.ts';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'product-1',
    business_id: 'business-1',
    name: 'Remera',
    description: 'Remera de algodón',
    price: 15000,
    currency: 'ARS',
    category_id: 'category-1',
    image: 'https://example.supabase.co/storage/v1/object/public/shop-images/business-1/main.webp',
    images: [
      'https://example.supabase.co/storage/v1/object/public/shop-images/business-1/gallery-1.webp',
      'https://example.supabase.co/storage/v1/object/public/shop-images/business-1/gallery-2.webp',
    ],
    stock: 8,
    sku: 'REM-001',
    sizes: ['S', 'M'],
    is_active: true,
    featured: true,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

function readSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

test('reemplazar, fallar o cancelar la subida no puede borrar la imagen anterior', () => {
  const mainUploader = readSource('../src/modules/shop/admin/ImageUploader.tsx');
  const galleryUploader = readSource('../src/modules/shop/admin/MultiImageUploader.tsx');

  for (const [name, source] of [
    ['ImageUploader', mainUploader],
    ['MultiImageUploader', galleryUploader],
  ]) {
    assert.doesNotMatch(
      source,
      /deleteStorageFile|deleteStorageFileSecure|onOldImageDelete/,
      `${name} no debe borrar ni programar el borrado de archivos de producto`,
    );
  }

  assert.match(mainUploader, /onUploadComplete\(publicUrl\)/);
  assert.match(mainUploader, /onUploadComplete\(''\)/);
  assert.match(galleryUploader, /onImagesChange\(updated\)/);
});

test('ShopAdmin conserva los archivos durante reemplazo y purga', () => {
  const source = readSource('../src/modules/shop/admin/ShopAdmin.tsx');

  assert.doesNotMatch(source, /deleteStorageFile|deleteStorageFileSecure|onOldImageDelete|extractStoragePath/);
  assert.match(source, /purgeProductFromTrash\(authInvoke/);
  assert.match(source, /purgeTrashProducts\(authInvoke/);
});

test('duplicar un producto comparte las referencias de imagen sin subir ni borrar archivos', () => {
  const original = makeProduct();
  const copy = buildDuplicateProductPayload(original);

  assert.equal(copy.name, 'Remera (copia)');
  assert.equal(copy.stock, 0);
  assert.equal(copy.image, original.image);
  assert.deepEqual(copy.images, original.images);
  assert.notStrictEqual(copy.images, original.images);
  assert.deepEqual(copy.sizes, original.sizes);
  assert.equal(copy.currency, original.currency);
  assert.equal(copy.category_id, original.category_id);
});

test('duplicar un producto con imagen compartida conserva ambas referencias', () => {
  const original = makeProduct();
  const copy = buildDuplicateProductPayload(original);
  const originalUrls = [original.image, ...original.images];
  const copyUrls = [copy.image, ...copy.images];

  assert.deepEqual(copyUrls, originalUrls);

  original.images.push('https://example.supabase.co/storage/v1/object/public/shop-images/business-1/new.webp');
  assert.deepEqual(copy.images, originalUrls.slice(1));
});

test('duplicar un producto sin imágenes devuelve referencias vacías', () => {
  const original = makeProduct({ image: null, images: [], sizes: [] });
  const copy = buildDuplicateProductPayload(original);

  assert.equal(copy.image, null);
  assert.deepEqual(copy.images, []);
  assert.deepEqual(copy.sizes, []);
});

test('duplicar un producto legado con campos nulos no rompe la copia', () => {
  const original = makeProduct();
  const legacy = { ...original, images: undefined, sizes: undefined } as unknown as Product;
  const copy = buildDuplicateProductPayload(legacy);

  assert.equal(copy.image, original.image);
  assert.deepEqual(copy.images, []);
  assert.deepEqual(copy.sizes, []);
});

test('la purga solo confirma product_purge y no realiza borrados de Storage', async () => {
  const calls: Array<{ fnName: string; body: Record<string, unknown> }> = [];
  const result = await purgeProductFromTrash(async (fnName, body) => {
    calls.push({ fnName, body });
    return { data: { success: true }, error: null };
  }, 'product-1');

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].fnName, 'admin-manage-shop');
  assert.deepEqual(calls[0].body, { action: 'product_purge', id: 'product-1' });
});

test('si falla la base de datos durante la purga no se confirma el borrado', async () => {
  const dbError = new Error('No se pudo eliminar el producto');
  const result = await purgeProductFromTrash(async () => ({ data: null, error: dbError }), 'product-1');

  assert.equal(result.ok, false);
  assert.equal(result.ok ? null : result.error, dbError);
});

test('si la purga no devuelve éxito no se confirma el borrado', async () => {
  const result = await purgeProductFromTrash(
    async () => ({ data: { success: false }, error: null }),
    'product-1',
  );

  assert.equal(result.ok, false);
  assert.equal(result.ok ? null : (result.error as Error).message, 'La purga no confirmó que el producto fue eliminado');
});

test('si la purga devuelve datos vacíos no se confirma el borrado', async () => {
  const result = await purgeProductFromTrash(
    async () => ({ data: null, error: null }),
    'product-1',
  );

  assert.equal(result.ok, false);
  assert.equal(result.ok ? null : (result.error as Error).message, 'La purga no confirmó que el producto fue eliminado');
});

test('un error de red durante la purga se informa como fallo', async () => {
  const networkError = new Error('network down');
  const result = await purgeProductFromTrash(async () => {
    throw networkError;
  }, 'product-1');

  assert.equal(result.ok, false);
  assert.equal(result.ok ? null : result.error, networkError);
});

test('vaciar la papelera conserva los productos cuya purga falló', async () => {
  const purgedIds: string[] = [];
  const result = await purgeTrashProducts(async (_fnName, body) => {
    const id = String(body.id);
    purgedIds.push(id);
    if (id === 'product-2') {
      return { data: null, error: new Error('DB error') };
    }
    return { data: { success: true }, error: null };
  }, [{ id: 'product-1' }, { id: 'product-2' }, { id: 'product-3' }]);

  assert.deepEqual(purgedIds, ['product-1', 'product-2', 'product-3']);
  assert.deepEqual(result.succeededIds, ['product-1', 'product-3']);
  assert.deepEqual(result.failed.map(item => item.id), ['product-2']);
});

test('vaciar la papelera continúa si una purga lanza una excepción', async () => {
  const purgedIds: string[] = [];
  const result = await purgeTrashProducts(async (_fnName, body) => {
    const id = String(body.id);
    purgedIds.push(id);
    if (id === 'product-1') {
      throw new Error('network down');
    }
    return { data: { success: true }, error: null };
  }, [{ id: 'product-1' }, { id: 'product-2' }]);

  assert.deepEqual(purgedIds, ['product-1', 'product-2']);
  assert.deepEqual(result.succeededIds, ['product-2']);
  assert.deepEqual(result.failed.map(item => item.id), ['product-1']);
});
