/**
 * Barcode → product via Open Beauty Facts (free, open database, CORS-enabled).
 * Called directly from the user's browser; coverage varies by country/brand,
 * so the UI always offers "scan the ingredient label" as the fallback.
 */
export interface BarcodeLookup {
  barcode: string;
  name: string;
  brand: string;
  ingredientsText: string;
  imageUrl?: string;
}

export async function lookupBarcode(barcode: string, signal?: AbortSignal): Promise<BarcodeLookup | null> {
  const fields = 'product_name,product_name_en,brands,ingredients_text,ingredients_text_en,image_front_small_url';
  const res = await fetch(
    `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`,
    { signal },
  );
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  const p = data.product;
  return {
    barcode,
    name: p.product_name_en || p.product_name || '',
    brand: (p.brands || '').split(',')[0].trim(),
    ingredientsText: p.ingredients_text_en || p.ingredients_text || '',
    imageUrl: p.image_front_small_url,
  };
}
