import type { Food, Nutrients, Serving } from '../types';
import { getLang, t } from '../i18n';

/**
 * Open Food Facts — açık lisanslı (ODbL) küresel ürün veritabanı.
 * Barkodlu paketli ürünler ve marka araması için kullanılır.
 */
const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_en,product_name_tr,product_name_es,product_name_de,brands,nutriments,serving_size,serving_quantity,quantity';

interface OFFProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  product_name_tr?: string;
  product_name_es?: string;
  product_name_de?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
  serving_size?: string;
  serving_quantity?: number | string;
}

function num(v: unknown): number | undefined {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
}

export function mapOFFProduct(p: OFFProduct): Food | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = num(n['energy_100g']) ?? num(n['energy-kj_100g']);
    if (kj !== undefined) kcal = kj / 4.184;
  }
  const localized = (p as Record<string, unknown>)['product_name_' + getLang()] as string | undefined;
  const name = (localized || p.product_name || p.product_name_en || '').trim();
  if (!name || kcal === undefined || !p.code) return null;
  const g = (k: string) => num(n[k]);
  const saltG = g('salt_100g');
  const sodiumG = g('sodium_100g') ?? (saltG !== undefined ? saltG / 2.5 : undefined);
  const per100: Nutrients = {
    calories: Math.round(kcal),
    protein: g('proteins_100g') ?? 0,
    carbs: g('carbohydrates_100g') ?? 0,
    fat: g('fat_100g') ?? 0,
    fiber: g('fiber_100g'),
    sugar: g('sugars_100g'),
    sat_fat: g('saturated-fat_100g'),
    trans_fat: g('trans-fat_100g'),
    sodium: sodiumG !== undefined ? Math.round(sodiumG * 1000) : undefined,
    cholesterol: g('cholesterol_100g') !== undefined ? Math.round(g('cholesterol_100g')! * 1000) : undefined,
    potassium: g('potassium_100g') !== undefined ? Math.round(g('potassium_100g')! * 1000) : undefined,
    calcium: g('calcium_100g') !== undefined ? Math.round(g('calcium_100g')! * 1000) : undefined,
    iron: g('iron_100g') !== undefined ? Math.round(g('iron_100g')! * 100000) / 100 : undefined,
  };
  const servings: Serving[] = [];
  const sq = num(p.serving_quantity);
  if (sq && sq > 0) servings.push({ label: `${t('unit.serving_off')}${p.serving_size ? ` (${p.serving_size})` : ''}`, grams: sq, unit: 'serving_off' });
  servings.push({ label: '100 g', grams: 100, unit: 'g100' }, { label: '1 g', grams: 1, unit: 'g1' });
  return {
    id: 'off-' + p.code,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code,
    source: 'off',
    per100,
    servings,
  };
}

export async function searchOFF(query: string, signal?: AbortSignal): Promise<Food[]> {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=25&lc=${getLang()}&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Online search failed: ' + res.status);
  const data = (await res.json()) as { products?: OFFProduct[] };
  return (data.products ?? []).map(mapOFFProduct).filter((f): f is Food => f !== null);
}

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<Food | null> {
  const clean = code.replace(/\D/g, '');
  if (!clean) return null;
  const res = await fetch(`${BASE}/api/v2/product/${clean}.json?fields=${FIELDS}`, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { status?: number; product?: OFFProduct };
  if (data.status !== 1 || !data.product) return null;
  return mapOFFProduct({ ...data.product, code: data.product.code || clean });
}
