import type { Product } from '../types';

export type DuplicateProductPayload = {
  name: string;
  description: string;
  price: number;
  currency: string;
  stock: number;
  image: string | null;
  images: string[];
  category_id: string | null;
  sizes: string[];
};

export function buildDuplicateProductPayload(product: Product): DuplicateProductPayload {
  return {
    name: `${product.name} (copia)`,
    description: product.description,
    price: product.price,
    currency: product.currency,
    stock: 0,
    image: product.image,
    images: [...(product.images ?? [])],
    category_id: product.category_id,
    sizes: [...(product.sizes ?? [])],
  };
}

type ShopInvoke = (
  fnName: string,
  body: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;

export type PurgeProductResult =
  | { ok: true }
  | { ok: false; error: unknown };

export type PurgeTrashResult = {
  succeededIds: string[];
  failed: Array<{ id: string; error: unknown }>;
};

export async function purgeProductFromTrash(
  invoke: ShopInvoke,
  id: string,
): Promise<PurgeProductResult> {
  try {
    const { data, error } = await invoke('admin-manage-shop', {
      action: 'product_purge',
      id,
    });

    if (error) return { ok: false, error };
    if ((data as { success?: unknown } | null)?.success !== true) {
      return { ok: false, error: new Error('La purga no confirmó que el producto fue eliminado') };
    }

    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function purgeTrashProducts(
  invoke: ShopInvoke,
  products: ReadonlyArray<{ id: string }>,
): Promise<PurgeTrashResult> {
  const succeededIds: string[] = [];
  const failed: Array<{ id: string; error: unknown }> = [];

  for (const product of products) {
    const result = await purgeProductFromTrash(invoke, product.id);
    if (result.ok) {
      succeededIds.push(product.id);
    } else {
      failed.push({ id: product.id, error: result.error });
    }
  }

  return { succeededIds, failed };
}
