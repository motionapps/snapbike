import { firstProductImageUrl } from '@hermodex/shared/shared-helpers/supplier-helpers/supplier_image_url';
import type { DietProduct } from '@hermodex/shared/shared-types/diet_product';
import { accessToken, API_URL } from './bikeofficeApi';
import { supabase } from './supabase';
import type { NewProduct } from './types';

/** BikeOffice's product, without the purchase price: customers may see the screen. */
export type SearchProduct = Omit<DietProduct, 'inPrice'> & {
  /** The image host holds a photo for it; undefined when the server didn't say. */
  hasImage?: boolean;
  /** The store's cashier has it in stock. */
  inStock?: boolean;
  /** The store's points for using it often; the server puts these first. */
  usageScore?: number;
};

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_URL}/api/suppliersearch${path}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
    signal,
  });
  if (!res.ok) throw new Error(`Produktsök misslyckades (${res.status}).`);
  return (await res.json()) as T;
}

/** A search hit as a task product; stock 1 = in stock, 0 = order item. */
export function productFromSearch(product: SearchProduct): NewProduct {
  return {
    name: product.name,
    price: product.sellPrice > 0 ? product.sellPrice : 0,
    articleNumber: product.articleNumber,
    ean: product.ean || undefined,
    supplier: product.supplier?.name || undefined,
    stock: product.inStock ? 1 : 0,
    hasImage: product.hasImage,
  };
}

/**
 * Where the product's photo should be on techlara.se. It may be missing there, so show a
 * placeholder on error; hasImage isn't checked, as the server says false when its image index is down.
 */
export function productImageUrl(product: NewProduct): string | undefined {
  if (!product.supplier) return undefined;
  return firstProductImageUrl(product.supplier, product.articleNumber, product.ean);
}

type ProductQuery = {
  /** Name, article number or EAN; '' lists the whole group. */
  query: string;
  /** Bidex groups to search in; empty = all. */
  groups: string[];
  inStockOnly: boolean;
};

/**
 * BikeOffice product search across all suppliers. Without a query it lists the
 * groups; without either there is nothing to find.
 */
export async function searchProducts(
  { query, groups, inStockOnly }: ProductQuery,
  signal?: AbortSignal
): Promise<SearchProduct[]> {
  const params = new URLSearchParams({ stockFlags: '1', ...(inStockOnly ? { inStock: '1' } : {}) });
  const search = async (path: string) =>
    (await getJson<{ products: SearchProduct[] }>(`/search${path}?${params}`, signal)).products;

  let products: SearchProduct[];
  if (query) {
    if (groups.length > 0) params.set('category', groups.join(','));
    products = await search(`/flex/${encodeURIComponent(query)}`);
  } else {
    // Each group comes ranked on its own, so the often used ones are lifted above all groups.
    products = (await Promise.all(groups.map((code) => search(`/category/${code}`))))
      .flat()
      .sort((a, b) => (b.usageScore ?? 0) - (a.usageScore ?? 0));
  }
  return inStockOnly ? products.map((product) => ({ ...product, inStock: true })) : products;
}

/** Gives the product a point for the store, so it comes higher in the next search. */
export async function recordProductUse({ articleNumber }: NewProduct): Promise<void> {
  if (!articleNumber) return;
  const { error } = await supabase.rpc('record_product_use', { article_number: articleNumber });
  if (error) console.warn(`Product use not recorded: ${error.message}`);
}

/** The store's stock of one article now; null when the store has no stock source. */
export async function fetchStoreStock(articleNumber: string, ean: string): Promise<number | null> {
  const params = new URLSearchParams({ articleNumber, ean });
  const body = await getJson<{ customerStock: number | null }>(`/customer-stock?${params}`);
  return body.customerStock;
}
